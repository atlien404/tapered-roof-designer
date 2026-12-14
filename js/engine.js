/**
 * Tapered insulation layout engine.
 *
 * Field surface
 * --------------
 * Every drain and scupper is a low point. Thickness grows with the four-way
 * (Chebyshev) run distance max(|dx|, |dy|). Contours are squares, so the
 * miters that carry water sit on the 45° lines — those are the valleys.
 * Where two lows produce the same thickness, the shared boundary is a ridge.
 * A gutter or low edge is a one-way plane: thickness = min + slope × the
 * perpendicular distance to the edge. The finished field is the LOWER
 * envelope of those surfaces, which is the drainage basin of the nearest low.
 *
 * Sumps are axis-aligned squares (they match the four-way metric). Inside the
 * sump, thickness rises from the minimum at the drain to minimum + sump depth
 * at the sump edge, then the field slope takes over. That keeps the membrane
 * from stepping.
 *
 * Saddles and crickets
 * --------------------
 * Between neighboring drains, a diamond saddle is overlaid at the cricket
 * slope (default twice the field). Height above the field equals cricket
 * slope × distance to the diamond edge, so the overlay is a hip roof tied to
 * zero at the drains and at the side points. NRCA's maximum length-to-width
 * ratio sets the diamond: 3:1 below 1/2 in/ft, 4:1 at 1/2 in/ft.
 *
 * A curb gets a cricket on its upslope face, two planes that peak at
 * (cricket slope × half the face width) against the curb and tie to zero at
 * the apex and the face corners. Crickets are shortened to stay on the roof.
 * NRCA's ratio is a maximum length, not a target that must be filled.
 *
 * Saddle and cricket build-up is estimated as an overlay on top of the field
 * panels (board feet and, where a factory series exists, letter counts).
 * A manufacturer may miter that build-up into the field instead. Treat the
 * takeoff as a planning quantity.
 *
 * Panels
 * ------
 * The roof is module-gridded at 4 ft. Each module's letter comes from the
 * thin-edge field thickness (cricket overlay is scheduled separately). When
 * the thin edge is past the top of the series, flat fill of one full series
 * span is added and the letters repeat. Partial edge modules count by the
 * square feet that actually land on the roof, then the waste percent rounds
 * the order up.
 */

import {
  FLAT_BOARD_THICKNESSES,
  closestSystem,
  defaultSeriesId,
  getSystem,
  systemSpan,
} from "./panel-series.js";

const EPS = 1e-6;

export function normalizeProject(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  const d = src.design || {};
  const slope = finiteOr(d.slope, 0.25);
  let seriesId = d.seriesId || defaultSeriesId(slope);
  const system = getSystem(seriesId);
  if (!system || Math.abs(system.slope - slope) > 1e-6) seriesId = defaultSeriesId(slope);
  return {
    version: 1,
    id: src.id || uid("job"),
    name: src.name || "Untitled roof",
    sections: (src.sections || []).map((s) => ({
      id: s.id || uid("sec"),
      name: s.name || "Section",
      x: num(s.x),
      y: num(s.y),
      w: Math.max(0, num(s.w)),
      h: Math.max(0, num(s.h)),
    })),
    drains: (src.drains || []).map((p, i) => ({
      id: p.id || uid("d"),
      name: p.name || `D${i + 1}`,
      x: num(p.x),
      y: num(p.y),
      sumpSize: Math.max(0, finiteOr(p.sumpSize, 4)),
      sumpDepth: Math.max(0, finiteOr(p.sumpDepth, 0.5)),
    })),
    scuppers: (src.scuppers || []).map((p, i) => ({
      id: p.id || uid("s"),
      name: p.name || `S${i + 1}`,
      x: num(p.x),
      y: num(p.y),
      sumpSize: Math.max(0, finiteOr(p.sumpSize, 0)),
      sumpDepth: Math.max(0, finiteOr(p.sumpDepth, 0)),
    })),
    lowEdges: (src.lowEdges || []).map((e, i) => ({
      id: e.id || uid("e"),
      name: e.name || `Edge ${i + 1}`,
      x1: num(e.x1),
      y1: num(e.y1),
      x2: num(e.x2),
      y2: num(e.y2),
    })),
    curbs: (src.curbs || []).map((c, i) => ({
      id: c.id || uid("c"),
      name: c.name || `Curb ${i + 1}`,
      x: num(c.x),
      y: num(c.y),
      w: Math.max(0, num(c.w)),
      h: Math.max(0, num(c.h)),
    })),
    design: {
      slope,
      seriesId,
      minThickness: Math.max(0, finiteOr(d.minThickness, 0.5)),
      baseLayers: (d.baseLayers || []).map((t) => Math.max(0, num(t))).filter((t) => t > 0),
      wastePct: Math.max(0, finiteOr(d.wastePct, 10)),
      rPerInch: Math.max(0, finiteOr(d.rPerInch, 5.7)),
      cricketFactor: Math.max(0, finiteOr(d.cricketFactor, 2)),
      buildSaddles: d.buildSaddles !== false,
      buildCrickets: d.buildCrickets !== false,
      lwRatio: d.lwRatio == null || d.lwRatio === "" ? null : Math.max(0.5, num(d.lwRatio)),
      panelSize: finiteOr(d.panelSize, 4) > 0 ? finiteOr(d.panelSize, 4) : 4,
      gridOriginX: finiteOr(d.gridOriginX, 0),
      gridOriginY: finiteOr(d.gridOriginY, 0),
      snap: finiteOr(d.snap, 1),
    },
  };
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function finiteOr(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function intersectRect(a, b) {
  if (!a || !b) return null;
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  if (x2 - x1 <= EPS || y2 - y1 <= EPS) return null;
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Area of the union of axis-aligned rectangles, optionally clipped. */
export function unionArea(rects, clip = null) {
  const list = [];
  for (const r of rects || []) {
    if (!r || r.w <= 0 || r.h <= 0) continue;
    const piece = clip ? intersectRect(r, clip) : r;
    if (piece && piece.w > 0 && piece.h > 0) list.push(piece);
  }
  if (!list.length) return 0;
  const xs = [];
  for (const r of list) xs.push(r.x, r.x + r.w);
  xs.sort((a, b) => a - b);
  const uniq = [];
  for (const x of xs) {
    if (!uniq.length || Math.abs(x - uniq[uniq.length - 1]) > 1e-8) uniq.push(x);
  }
  let area = 0;
  for (let i = 0; i < uniq.length - 1; i++) {
    const x0 = uniq[i];
    const x1 = uniq[i + 1];
    const mid = (x0 + x1) / 2;
    const intervals = [];
    for (const r of list) {
      if (mid > r.x + 1e-9 && mid < r.x + r.w - 1e-9) intervals.push([r.y, r.y + r.h]);
    }
    intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let covered = 0;
    let cs = null;
    let ce = null;
    for (const [a, b] of intervals) {
      if (cs === null) {
        cs = a;
        ce = b;
      } else if (a > ce) {
        covered += ce - cs;
        cs = a;
        ce = b;
      } else ce = Math.max(ce, b);
    }
    if (cs !== null) covered += ce - cs;
    area += covered * (x1 - x0);
  }
  return area;
}

export function boundsOf(rects) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects || []) {
    if (!r || r.w < 0 || r.h < 0) continue;
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.w);
    maxY = Math.max(maxY, r.y + r.h);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

export function pointInRoof(project, x, y, eps = EPS) {
  return (project.sections || []).some(
    (s) => x >= s.x - eps && x <= s.x + s.w + eps && y >= s.y - eps && y <= s.y + s.h + eps,
  );
}

export function pointInCurb(project, x, y, eps = 1e-4) {
  return (project.curbs || []).some(
    (c) => x > c.x + eps && x < c.x + c.w - eps && y > c.y + eps && y < c.y + c.h - eps,
  );
}

function onRectBoundary(r, x, y, tol = 0.03) {
  const insideX = x >= r.x - tol && x <= r.x + r.w + tol;
  const insideY = y >= r.y - tol && y <= r.y + r.h + tol;
  if (!insideX || !insideY) return false;
  const left = Math.abs(x - r.x) <= tol;
  const right = Math.abs(x - (r.x + r.w)) <= tol;
  const bottom = Math.abs(y - r.y) <= tol;
  const top = Math.abs(y - (r.y + r.h)) <= tol;
  return left || right || bottom || top;
}

export function isExteriorPerimeter(project, x, y) {
  let on = false;
  for (const s of project.sections) {
    if (onRectBoundary(s, x, y, 0.04)) on = true;
  }
  if (!on) return false;
  const probe = 0.08;
  const outside = [
    [probe, 0],
    [-probe, 0],
    [0, probe],
    [0, -probe],
  ].some(([dx, dy]) => !pointInRoof(project, x + dx, y + dy, 0));
  return outside;
}

function piecesInRoof(rects, sections, clip) {
  const pieces = [];
  for (const r of rects || []) {
    for (const s of sections || []) {
      let i = intersectRect(r, s);
      if (!i) continue;
      if (clip) i = intersectRect(i, clip);
      if (i && i.w > 0 && i.h > 0) pieces.push(i);
    }
  }
  return pieces;
}

export function roofArea(project) {
  const gross = unionArea(project.sections);
  const curb = unionArea(piecesInRoof(project.curbs, project.sections, null));
  return Math.max(0, gross - curb);
}

export function baseThickness(project) {
  return (project.design.baseLayers || []).reduce((s, t) => s + t, 0);
}

export function cricketSlopeOf(design) {
  return design.slope * design.cricketFactor;
}

export function lwRatioOf(design) {
  if (design.lwRatio && design.lwRatio > 0) return design.lwRatio;
  return design.slope >= 0.5 - 1e-9 ? 4 : 3;
}

function pointFeatures(project) {
  const list = [];
  (project.drains || []).forEach((d, i) => {
    list.push({
      ...d,
      kind: "drain",
      name: d.name || `D${i + 1}`,
    });
  });
  (project.scuppers || []).forEach((s, i) => {
    list.push({
      ...s,
      kind: "scupper",
      name: s.name || `S${i + 1}`,
    });
  });
  return list;
}

/** Four-way run distance from a point low, in feet. */
export function pointLowDistance(feat, x, y) {
  return Math.max(Math.abs(x - feat.x), Math.abs(y - feat.y));
}

export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Taper thickness (inches) if the whole roof drained only to this feature.
 * Does not include base layers or cricket overlay.
 */
export function thicknessFromFeature(feat, x, y, design) {
  const minT = design.minThickness;
  const slope = design.slope;
  if (feat.kind === "edge") {
    const d = distToSegment(x, y, feat.x1, feat.y1, feat.x2, feat.y2);
    return minT + slope * d;
  }
  const d = pointLowDistance(feat, x, y);
  const r = Math.max(0, (feat.sumpSize || 0) / 2);
  const depth = Math.max(0, feat.sumpDepth || 0);
  if (r > 0 && d <= r) return minT + depth * (d / r);
  return minT + depth + slope * Math.max(0, d - r);
}

function allFeatures(project) {
  const edges = (project.lowEdges || []).map((e, i) => ({
    ...e,
    kind: "edge",
    name: e.name || `Edge ${i + 1}`,
  }));
  return [...pointFeatures(project), ...edges];
}

export function fieldThicknessAt(project, x, y, opts = {}) {
  if (!pointInRoof(project, x, y)) return null;
  if (!opts.ignoreCurbs && pointInCurb(project, x, y)) return null;
  const feats = allFeatures(project);
  if (!feats.length) return null;
  let best = Infinity;
  for (const f of feats) {
    const t = thicknessFromFeature(f, x, y, project.design);
    if (t < best) best = t;
  }
  return best;
}

export function governorAt(project, x, y) {
  if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) return null;
  const feats = allFeatures(project);
  if (!feats.length) return null;
  let best = null;
  let bestT = Infinity;
  for (const f of feats) {
    const t = thicknessFromFeature(f, x, y, project.design);
    if (t < bestT - 1e-4) {
      bestT = t;
      best = f;
    }
  }
  return best ? { id: best.id, kind: best.kind, name: best.name, t: bestT } : null;
}

function segmentMostlyInside(project, a, b) {
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) return false;
  }
  return true;
}

function makeSaddle(a, b, lw) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = Math.hypot(dx, dy);
  if (L < 4) return null;
  const ux = dx / L;
  const uy = dy / L;
  const vx = -uy;
  const vy = ux;
  const halfL = L / 2;
  const W = L / lw;
  const halfW = W / 2;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const verts = [
    { x: mx - ux * halfL, y: my - uy * halfL },
    { x: mx + vx * halfW, y: my + vy * halfW },
    { x: mx + ux * halfL, y: my + uy * halfL },
    { x: mx - vx * halfW, y: my - vy * halfW },
  ];
  const side = Math.hypot(verts[1].x - verts[0].x, verts[1].y - verts[0].y);
  const area = (L * W) / 2;
  const inradius = side > 0 ? area / (2 * side) : 0;
  return {
    id: `saddle-${a.id}-${b.id}`,
    kind: "saddle",
    aId: a.id,
    bId: b.id,
    aName: a.name,
    bName: b.name,
    L,
    W,
    halfL,
    halfW,
    mx,
    my,
    ux,
    uy,
    vx,
    vy,
    verts,
    inradius,
  };
}

export function pointInSaddle(s, x, y) {
  const dx = x - s.mx;
  const dy = y - s.my;
  const along = Math.abs(dx * s.ux + dy * s.uy);
  const across = Math.abs(dx * s.vx + dy * s.vy);
  return along / s.halfL + across / s.halfW <= 1 + 1e-6;
}

export function saddleInset(s, x, y) {
  if (!pointInSaddle(s, x, y)) return 0;
  let d = Infinity;
  for (let i = 0; i < s.verts.length; i++) {
    const p = s.verts[i];
    const q = s.verts[(i + 1) % s.verts.length];
    d = Math.min(d, distToSegment(x, y, p.x, p.y, q.x, q.y));
  }
  return d;
}

function barycentric(px, py, a, b, c) {
  const v0x = b.x - a.x;
  const v0y = b.y - a.y;
  const v1x = c.x - a.x;
  const v1y = c.y - a.y;
  const v2x = px - a.x;
  const v2y = py - a.y;
  const den = v0x * v1y - v1x * v0y;
  if (Math.abs(den) < 1e-12) return null;
  const v = (v2x * v1y - v1x * v2y) / den;
  const w = (v0x * v2y - v2x * v0y) / den;
  const u = 1 - v - w;
  return { u, v, w };
}

function heightOnTri(x, y, a, b, c, H) {
  const bary = barycentric(x, y, a, b, c);
  if (!bary) return 0;
  if (bary.u < -1e-4 || bary.v < -1e-4 || bary.w < -1e-4) return 0;
  return H * Math.max(0, bary.v);
}

function downhillVector(project, x, y) {
  const eps = 0.75;
  const read = (xx, yy) => fieldThicknessAt(project, xx, yy, { ignoreCurbs: true });
  const t0 = read(x, y);
  if (t0 == null) return null;
  const sample = (xx, yy) => {
    const t = read(xx, yy);
    return t == null ? t0 : t;
  };
  const gx = (sample(x + eps, y) - sample(x - eps, y)) / (2 * eps);
  const gy = (sample(x, y + eps) - sample(x, y - eps)) / (2 * eps);
  const g = Math.hypot(gx, gy);
  if (g < 0.01) return null;
  return { upx: gx / g, upy: gy / g, downx: -gx / g, downy: -gy / g, slope: g };
}

function cricketFits(project, curb, c1, c2, apex) {
  const pts = [apex];
  for (let k = 1; k <= 5; k++) {
    const t = k / 5;
    pts.push({
      x: c1.x + (apex.x - c1.x) * t,
      y: c1.y + (apex.y - c1.y) * t,
    });
    pts.push({
      x: c2.x + (apex.x - c2.x) * t,
      y: c2.y + (apex.y - c2.y) * t,
    });
  }
  return pts.every((p) => pointInRoof(project, p.x, p.y) && !pointInAnyCurbExcept(project, p.x, p.y, curb.id));
}

function pointInAnyCurbExcept(project, x, y, ignoreId) {
  return (project.curbs || []).some(
    (c) =>
      c.id !== ignoreId &&
      x > c.x + 1e-4 &&
      x < c.x + c.w - 1e-4 &&
      y > c.y + 1e-4 &&
      y < c.y + c.h - 1e-4,
  );
}

function buildCricket(project, curb, design) {
  const cx = curb.x + curb.w / 2;
  const cy = curb.y + curb.h / 2;
  const flow = downhillVector(project, cx, cy);
  if (!flow) return { cricket: null, warning: `${curb.name} sits on a flat spot — no cricket direction.` };
  const faces = [
    { name: "south", x1: curb.x, y1: curb.y, x2: curb.x + curb.w, y2: curb.y, nx: 0, ny: -1 },
    { name: "north", x1: curb.x, y1: curb.y + curb.h, x2: curb.x + curb.w, y2: curb.y + curb.h, nx: 0, ny: 1 },
    { name: "west", x1: curb.x, y1: curb.y, x2: curb.x, y2: curb.y + curb.h, nx: -1, ny: 0 },
    { name: "east", x1: curb.x + curb.w, y1: curb.y, x2: curb.x + curb.w, y2: curb.y + curb.h, nx: 1, ny: 0 },
  ];
  let face = faces[0];
  let best = -Infinity;
  for (const f of faces) {
    const dot = f.nx * flow.upx + f.ny * flow.upy;
    if (dot > best) {
      best = dot;
      face = f;
    }
  }
  if (best < 0.2) return { cricket: null, warning: `${curb.name} has no clear upslope face for a cricket.` };
  const c1 = { x: face.x1, y: face.y1 };
  const c2 = { x: face.x2, y: face.y2 };
  const width = Math.hypot(c2.x - c1.x, c2.y - c1.y);
  const m = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
  const desired = lwRatioOf(design) * width;
  const cSlope = cricketSlopeOf(design);
  const H = cSlope * (width / 2);
  let L = 0;
  for (let len = desired; len >= 1; len -= 0.5) {
    const apex = { x: m.x + flow.upx * len, y: m.y + flow.upy * len };
    if (cricketFits(project, curb, c1, c2, apex)) {
      L = len;
      break;
    }
  }
  if (L < 1) return { cricket: null, warning: `${curb.name} does not have room on the roof for a cricket.` };
  const apex = { x: m.x + flow.upx * L, y: m.y + flow.upy * L };
  const reversal = design.slope > 0 && H / L > design.slope + 1e-6;
  return {
    cricket: {
      id: `cricket-${curb.id}`,
      kind: "cricket",
      curbId: curb.id,
      name: curb.name,
      face: face.name,
      c1,
      c2,
      m,
      apex,
      width,
      length: L,
      H,
      lw: L / width,
    },
    warning: reversal
      ? `${curb.name} cricket is short enough that the ridge may slope back toward the curb. Lengthen the upslope run or lower the cricket factor.`
      : null,
  };
}

export function cricketAddAt(cricket, x, y) {
  if (!cricket) return 0;
  const h1 = heightOnTri(x, y, cricket.c1, cricket.m, cricket.apex, cricket.H);
  const h2 = heightOnTri(x, y, cricket.c2, cricket.m, cricket.apex, cricket.H);
  return Math.max(h1, h2);
}

function traceValleys(project) {
  const valleys = [];
  const dirs = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const low of pointFeatures(project)) {
    for (const dir of dirs) {
      const pts = [{ x: low.x, y: low.y }];
      for (let s = 1; s <= 4000; s++) {
        const x = low.x + dir[0] * s * 0.5;
        const y = low.y + dir[1] * s * 0.5;
        if (!pointInRoof(project, x, y)) break;
        if (pointInCurb(project, x, y)) break;
        const g = governorAt(project, x, y);
        if (!g || g.id !== low.id) break;
        // Stop on the ridge, where another feature matches this thickness.
        let tied = false;
        for (const other of allFeatures(project)) {
          if (other.id === low.id) continue;
          const tOther = thicknessFromFeature(other, x, y, project.design);
          if (tOther <= g.t + 0.02) {
            tied = true;
            break;
          }
        }
        pts.push({ x, y });
        if (tied) break;
      }
      if (pts.length > 3) valleys.push({ lowId: low.id, name: low.name, pts });
    }
  }
  return valleys;
}

function traceRidges(project) {
  const box = boundsOf(project.sections);
  if (!box) return [];
  const step = 1;
  const govCache = new Map();
  const gov = (x, y) => {
    const k = `${x},${y}`;
    if (govCache.has(k)) return govCache.get(k);
    const g = governorAt(project, x, y);
    govCache.set(k, g);
    return g;
  };
  const idOf = (x, y) => gov(x, y)?.id || null;
  const segments = [];
  const x0 = Math.floor(box.minX);
  const y0 = Math.floor(box.minY);
  const x1 = Math.ceil(box.maxX);
  const y1 = Math.ceil(box.maxY);
  for (let x = x0; x < x1; x += step) {
    for (let y = y0; y < y1; y += step) {
      const corners = [
        [x, y],
        [x + step, y],
        [x + step, y + step],
        [x, y + step],
      ];
      const ids = corners.map(([cx, cy]) => idOf(cx, cy));
      const hits = [];
      for (let e = 0; e < 4; e++) {
        const a = corners[e];
        const b = corners[(e + 1) % 4];
        if (!ids[e] || !ids[(e + 1) % 4] || ids[e] === ids[(e + 1) % 4]) continue;
        const pt = equalThicknessPoint(project, a[0], a[1], b[0], b[1], ids[e], ids[(e + 1) % 4]);
        if (pt && pointInRoof(project, pt.x, pt.y) && !pointInCurb(project, pt.x, pt.y)) hits.push(pt);
      }
      if (hits.length === 2) segments.push([hits[0], hits[1]]);
      else if (hits.length === 4) {
        segments.push([hits[0], hits[1]], [hits[2], hits[3]]);
      }
    }
  }
  return mergeSegments(segments);
}

function equalThicknessPoint(project, x1, y1, x2, y2, idA, idB) {
  const featA = allFeatures(project).find((f) => f.id === idA);
  const featB = allFeatures(project).find((f) => f.id === idB);
  if (!featA || !featB) return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  let a = 0;
  let b = 1;
  for (let k = 0; k < 14; k++) {
    const m = (a + b) / 2;
    const x = x1 + (x2 - x1) * m;
    const y = y1 + (y2 - y1) * m;
    const tA = thicknessFromFeature(featA, x, y, project.design);
    const tB = thicknessFromFeature(featB, x, y, project.design);
    if (tA <= tB) a = m;
    else b = m;
  }
  const m = (a + b) / 2;
  return { x: x1 + (x2 - x1) * m, y: y1 + (y2 - y1) * m };
}

function qkey(p) {
  return `${Math.round(p.x * 20) / 20},${Math.round(p.y * 20) / 20}`;
}

function mergeSegments(segments) {
  const adj = new Map();
  const add = (k, other) => {
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push(other);
  };
  for (const [a, b] of segments) {
    const ka = qkey(a);
    const kb = qkey(b);
    if (ka === kb) continue;
    add(ka, { key: kb, p: b });
    add(kb, { key: ka, p: a });
  }
  const used = new Set();
  const edgeId = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const lines = [];
  for (const start of adj.keys()) {
    const neighbors = adj.get(start) || [];
    if (neighbors.length !== 1 && neighbors.length !== 0) continue;
    // Walk from endpoints, and also from unused junctions later.
  }
  const starts = [...adj.keys()];
  for (const start of starts) {
    const deg = (adj.get(start) || []).length;
    if (deg !== 1) continue;
    const line = walkChain(start, adj, used, edgeId);
    if (line.length > 1) lines.push(simplify(line));
  }
  for (const start of starts) {
    for (const n of adj.get(start) || []) {
      if (used.has(edgeId(start, n.key))) continue;
      const line = walkChain(start, adj, used, edgeId);
      if (line.length > 1) lines.push(simplify(line));
    }
  }
  return lines;
}

function walkChain(start, adj, used, edgeId) {
  const line = [];
  let prev = null;
  let cur = start;
  const first = (adj.get(cur) || [])[0];
  if (!first) return line;
  line.push(parseKey(cur));
  while (cur) {
    const nexts = (adj.get(cur) || []).filter((n) => n.key !== prev && !used.has(edgeId(cur, n.key)));
    if (!nexts.length) break;
    const n = nexts[0];
    used.add(edgeId(cur, n.key));
    line.push({ x: round2(n.p.x), y: round2(n.p.y) });
    prev = cur;
    cur = n.key;
    if (line.length > 10000) break;
  }
  return line;
}

function parseKey(k) {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
}
function round2(v) {
  return Math.round(v * 100) / 100;
}

function simplify(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const bcx = c.x - b.x;
    const bcy = c.y - b.y;
    const cross = abx * bcy - aby * bcx;
    if (Math.abs(cross) > 0.15) out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function polylineLength(pts) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return n;
}

export function computeLayout(project) {
  const design = project.design;
  const lw = lwRatioOf(design);
  const warnings = [];
  const drains = project.drains;
  const saddles = [];
  if (design.buildSaddles) {
    for (let i = 0; i < drains.length; i++) {
      for (let j = i + 1; j < drains.length; j++) {
        const a = drains[i];
        const b = drains[j];
        if (!segmentMostlyInside(project, a, b)) continue;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const tA = thicknessFromFeature(a, mx, my, design);
        const tB = thicknessFromFeature(b, mx, my, design);
        const gate = Math.min(tA, tB);
        let blocked = false;
        for (const f of allFeatures(project)) {
          if (f.id === a.id || f.id === b.id) continue;
          const t = thicknessFromFeature(f, mx, my, design);
          if (t < gate - 0.05) blocked = true;
        }
        if (blocked) continue;
        const saddle = makeSaddle(a, b, lw);
        if (saddle) saddles.push(saddle);
      }
    }
  }
  const crickets = [];
  if (design.buildCrickets) {
    for (const curb of project.curbs) {
      const built = buildCricket(project, curb, design);
      if (built.warning) warnings.push(built.warning);
      if (built.cricket) crickets.push(built.cricket);
    }
  }
  const valleys = traceValleys(project);
  const ridges = traceRidges(project);
  const hips = [];
  for (const s of saddles) {
    for (const v of s.verts) hips.push([{ x: s.mx, y: s.my }, { x: v.x, y: v.y }]);
  }
  for (const c of crickets) hips.push([c.m, c.apex]);
  return { saddles, crickets, valleys, ridges, hips, warnings, lw };
}

export function overlayAt(project, layout, x, y) {
  if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) return 0;
  const cSlope = cricketSlopeOf(project.design);
  let saddle = 0;
  if (project.design.buildSaddles) {
    for (const s of layout.saddles) saddle = Math.max(saddle, cSlope * saddleInset(s, x, y));
  }
  let cricket = 0;
  if (project.design.buildCrickets) {
    for (const c of layout.crickets) cricket = Math.max(cricket, cricketAddAt(c, x, y));
  }
  return saddle + cricket;
}

export function totalThicknessAt(project, layout, x, y) {
  const field = fieldThicknessAt(project, x, y);
  if (field == null) return null;
  return baseThickness(project) + field + overlayAt(project, layout, x, y);
}

export function breakFill(inches) {
  const boards = [];
  let left = Math.round(Number(inches) * 1000) / 1000;
  if (!(left > 0)) return boards;
  for (const size of FLAT_BOARD_THICKNESSES) {
    while (left + 1e-6 >= size) {
      boards.push(size);
      left = Math.round((left - size) * 1000) / 1000;
    }
  }
  if (left > 0.02) boards.push(left);
  return boards;
}

/**
 * Map a thin-edge taper thickness (inches) to a panel letter plus flat fill.
 * The thin edge is the low side of the 4 ft module, toward the drain.
 */
export function mapTaperToPanel(system, thickness) {
  const panels = system.panels;
  const t0 = panels[0].min;
  const span = systemSpan(system);
  if (!(span > 0)) throw new Error(`Panel system ${system.id} has no span`);
  if (thickness < t0 - 1e-6) {
    return { letter: panels[0].letter, fill: 0, panel: panels[0], repeats: 0, belowMin: true };
  }
  const excess = thickness - t0;
  let repeats = Math.floor((excess + 1e-9) / span);
  let rem = excess - repeats * span;
  rem = Math.round(rem * 1e6) / 1e6;
  if (rem >= span - 1e-6) {
    repeats += 1;
    rem = 0;
  }
  if (rem < 0) rem = 0;
  let chosen = panels[panels.length - 1];
  for (let i = 0; i < panels.length; i++) {
    const a = Math.round((panels[i].min - t0) * 1e6) / 1e6;
    const b = Math.round((panels[i].max - t0) * 1e6) / 1e6;
    const last = i === panels.length - 1;
    if (rem >= a - 1e-6 && (rem < b - 1e-6 || (last && rem <= b + 1e-6))) {
      chosen = panels[i];
      break;
    }
  }
  return {
    letter: chosen.letter,
    fill: Math.round(repeats * span * 1000) / 1000,
    panel: chosen,
    repeats,
    belowMin: false,
  };
}

export function orderQty(net, wastePct) {
  if (!(net > 1e-8)) return 0;
  return Math.ceil(net * (1 + wastePct / 100) - 1e-9);
}

function rectContainsRect(outer, inner) {
  return (
    inner.x >= outer.x - 1e-8 &&
    inner.y >= outer.y - 1e-8 &&
    inner.x + inner.w <= outer.x + outer.w + 1e-8 &&
    inner.y + inner.h <= outer.y + outer.h + 1e-8
  );
}

function cellRoofArea(project, cell) {
  const curbs = project.curbs || [];
  const sections = project.sections || [];
  const hitsCurb = curbs.some((c) => intersectRect(c, cell));
  const container = sections.find((s) => rectContainsRect(s, cell));
  if (container && !hitsCurb && sections.length === 1) return cell.w * cell.h;
  if (container && !hitsCurb && sections.every((s) => s === container || !intersectRect(s, cell))) {
    return cell.w * cell.h;
  }
  if (!sections.some((s) => intersectRect(s, cell))) return 0;
  const onRoof = unionArea(piecesInRoof([cell], sections, null));
  if (!hitsCurb) return onRoof;
  const onCurb = unionArea(piecesInRoof(curbs, sections, cell));
  return Math.max(0, onRoof - onCurb);
}

function forEachModule(project, cb) {
  const box = boundsOf(project.sections);
  if (!box) return;
  const size = project.design.panelSize;
  const ox = project.design.gridOriginX;
  const oy = project.design.gridOriginY;
  const i0 = Math.floor((box.minX - ox) / size);
  const i1 = Math.floor((box.maxX - ox - 1e-9) / size);
  const j0 = Math.floor((box.minY - oy) / size);
  const j1 = Math.floor((box.maxY - oy - 1e-9) / size);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      cb({ x: ox + i * size, y: oy + j * size, w: size, h: size });
    }
  }
}

function moduleSamples(project, cell) {
  const pts = [];
  const inset = Math.min(0.2, cell.w / 10);
  const seeds = [
    [cell.x + inset, cell.y + inset],
    [cell.x + cell.w - inset, cell.y + inset],
    [cell.x + inset, cell.y + cell.h - inset],
    [cell.x + cell.w - inset, cell.y + cell.h - inset],
    [cell.x + cell.w / 2, cell.y + cell.h / 2],
  ];
  for (const [x, y] of seeds) {
    if (pointInRoof(project, x, y) && !pointInCurb(project, x, y)) pts.push([x, y]);
  }
  if (pts.length) return pts;
  for (let a = 1; a <= 3; a++) {
    for (let b = 1; b <= 3; b++) {
      const x = cell.x + (a / 4) * cell.w;
      const y = cell.y + (b / 4) * cell.h;
      if (pointInRoof(project, x, y) && !pointInCurb(project, x, y)) pts.push([x, y]);
    }
  }
  return pts;
}

function integrate(project, layout, step, fn) {
  const box = boundsOf(project.sections);
  if (!box) return { area: 0, sum: 0 };
  let area = 0;
  let sum = 0;
  const xStart = box.minX + step / 2;
  const yStart = box.minY + step / 2;
  for (let y = yStart; y < box.maxY - 1e-8; y += step) {
    for (let x = xStart; x < box.maxX - 1e-8; x += step) {
      const cell = { x: x - step / 2, y: y - step / 2, w: step, h: step };
      const a = cellRoofArea(project, cell);
      if (a <= 1e-8) continue;
      const value = fn(x, y);
      if (value == null || !Number.isFinite(value)) continue;
      area += a;
      sum += value * a;
    }
  }
  return { area, sum };
}

function findHighPoints(project, layout) {
  const thickness = (x, y) => totalThicknessAt(project, layout, x, y);
  const pts = [];
  for (const s of layout.saddles) {
    const t = thickness(s.mx, s.my);
    if (t != null) pts.push({ x: s.mx, y: s.my, t, role: "saddle" });
  }
  for (const sec of project.sections) {
    for (const [x, y] of [
      [sec.x, sec.y],
      [sec.x + sec.w, sec.y],
      [sec.x, sec.y + sec.h],
      [sec.x + sec.w, sec.y + sec.h],
    ]) {
      if (!isExteriorPerimeter(project, x, y)) continue;
      const t = thickness(x, y);
      if (t != null) pts.push({ x, y, t, role: "corner" });
    }
  }
  pts.sort((a, b) => b.t - a.t || a.x - b.x || a.y - b.y);
  const kept = [];
  for (const p of pts) {
    if (kept.some((k) => Math.hypot(k.x - p.x, k.y - p.y) < 8)) continue;
    kept.push(p);
    if (kept.length >= 6) break;
  }
  return kept;
}

function maxAlong(project, layout, x1, y1, x2, y2, accept) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.ceil(len / 0.5));
  let best = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x1 + (x2 - x1) * u;
    const y = y1 + (y2 - y1) * u;
    if (accept && !accept(x, y)) continue;
    const t = totalThicknessAt(project, layout, x, y);
    if (t == null) continue;
    if (!best || t > best.t) best = { x, y, t };
  }
  return best;
}

function maxOf(bests) {
  let best = null;
  for (const b of bests) {
    if (b && (!best || b.t > best.t)) best = b;
  }
  return best;
}

function slopeArrows(project, layout) {
  const box = boundsOf(project.sections);
  if (!box) return [];
  const arrows = [];
  const step = box.w > 160 || box.h > 160 ? 12 : 8;
  for (let y = box.minY + step / 2; y < box.maxY; y += step) {
    for (let x = box.minX + step / 2; x < box.maxX; x += step) {
      if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) continue;
      const insideSump = project.drains.some((d) => pointLowDistance(d, x, y) < Math.max(0, d.sumpSize / 2) + 0.5);
      if (insideSump) continue;
      const eps = 0.8;
      const t = (xx, yy) => totalThicknessAt(project, layout, xx, yy);
      const t0 = t(x, y);
      if (t0 == null) continue;
      const gx = ((t(x + eps, y) ?? t0) - (t(x - eps, y) ?? t0)) / (2 * eps);
      const gy = ((t(x, y + eps) ?? t0) - (t(x, y - eps) ?? t0)) / (2 * eps);
      const g = Math.hypot(gx, gy);
      if (g < 0.03) continue;
      arrows.push({ x, y, dx: -gx / g, dy: -gy / g });
    }
  }
  return arrows;
}

function accumulateBoards(map, thickness, area) {
  const key = String(Math.round(thickness * 1000) / 1000);
  map.set(key, (map.get(key) || 0) + area);
}

function boardsFromMap(map, wastePct, panelArea) {
  const rows = [];
  const keys = [...map.keys()].sort((a, b) => Number(b) - Number(a));
  for (const key of keys) {
    const thickness = Number(key);
    const sqft = map.get(key);
    const netSheets = sqft / panelArea;
    rows.push({
      thickness,
      sqft,
      netSheets,
      orderSheets: orderQty(netSheets, wastePct),
      netBoardFeet: sqft * thickness,
      orderBoardFeet: orderQty(netSheets, wastePct) * panelArea * thickness,
    });
  }
  return rows;
}

function emptyAnalyze(project, warnings) {
  return {
    project,
    warnings,
    area: 0,
    squares: 0,
    base: baseThickness(project),
    minDesign: project.design.minThickness + baseThickness(project),
    maxThickness: 0,
    avgThickness: 0,
    avgR: 0,
    maxHigh: null,
    maxPerimeter: null,
    maxCurbEdge: null,
    highPoints: [],
    layout: { saddles: [], crickets: [], valleys: [], ridges: [], hips: [], warnings: [], lw: lwRatioOf(project.design) },
    arrows: [],
    cells: [],
    panels: [],
    cutModules: 0,
    modules: 0,
    fillBoards: [],
    baseBoards: [],
    cricket: emptyCricket(),
    designBoardFeet: 0,
    fieldBoardFeet: 0,
    baseBoardFeet: 0,
    nominalOrderBoardFeet: 0,
  };
}

function emptyCricket() {
  return {
    slope: 0,
    system: null,
    items: [],
    panels: [],
    netBoardFeet: 0,
    orderBoardFeet: 0,
    netArea: 0,
  };
}

export function analyze(input) {
  const project = normalizeProject(input);
  const warnings = [];
  if (!project.sections.length) {
    warnings.push("Add at least one roof section.");
    return emptyAnalyze(project, warnings);
  }
  if (!allFeatures(project).length) {
    warnings.push("Add a drain, scupper, or low edge before the slope can be calculated.");
  }
  const system = getSystem(project.design.seriesId);
  if (!system) warnings.push("No panel series matches this slope. Edit js/panel-series.js to add one.");

  for (const d of project.drains) {
    if (!pointInRoof(project, d.x, d.y)) warnings.push(`${d.name} is outside the roof.`);
  }
  for (const s of project.scuppers) {
    if (!pointInRoof(project, s.x, s.y)) warnings.push(`${s.name} is outside the roof.`);
  }

  const layout = computeLayout(project);
  warnings.push(...layout.warnings);

  const cSlope = cricketSlopeOf(project.design);
  if ((layout.saddles.length || layout.crickets.length) && cSlope > 0.5 + 1e-6) {
    warnings.push(
      `Cricket slope is ${cSlope.toFixed(3)} in/ft. Common factory panels stop at 1/2 in/ft. NRCA keeps saddle material at 1/2 in/ft on a 1/2 in/ft roof (set the cricket factor to 1). Board feet are still estimated.`,
    );
  }
  if (project.design.slope + 1e-9 < 0.25) {
    warnings.push(
      "Under 1/4 in/ft. New low-slope roofs are usually designed at 1/4 in/ft minimum. 1/8 and 3/16 are common on re-roofs where the target is positive drainage.",
    );
  }
  if (project.design.minThickness + 1e-6 < (system?.panels[0].min ?? 0)) {
    warnings.push(
      `Minimum thickness ${project.design.minThickness}" is below the ${system.panels[0].letter} panel (${system.panels[0].min}"). The thin edge will be counted as ${system.panels[0].letter}, which is thicker than the minimum.`,
    );
  }

  const area = roofArea(project);
  const squares = area / 100;
  const panelArea = project.design.panelSize * project.design.panelSize;
  const waste = project.design.wastePct;

  const cells = [];
  const byLetter = new Map();
  const fillMap = new Map();
  let cutModules = 0;
  let modules = 0;

  if (system && allFeatures(project).length) {
    forEachModule(project, (cell) => {
      const fracArea = cellRoofArea(project, cell);
      if (fracArea < 0.05) return;
      const samples = moduleSamples(project, cell);
      if (!samples.length) return;
      let thin = Infinity;
      let thick = -Infinity;
      const govs = new Set();
      for (const [x, y] of samples) {
        const t = fieldThicknessAt(project, x, y);
        if (t == null) continue;
        thin = Math.min(thin, t);
        thick = Math.max(thick, t);
        const g = governorAt(project, x, y);
        if (g) govs.add(g.id);
      }
      if (!Number.isFinite(thin)) return;
      const mapped = mapTaperToPanel(system, thin);
      const cut = govs.size > 1 || thick - thin > project.design.slope * cell.w + 0.35;
      if (cut) cutModules += 1;
      modules += 1;
      const frac = fracArea / panelArea;
      const entry = byLetter.get(mapped.letter) || {
        letter: mapped.letter,
        panel: mapped.panel,
        net: 0,
        netArea: 0,
        belowMin: false,
      };
      entry.net += frac;
      entry.netArea += fracArea;
      entry.belowMin = entry.belowMin || mapped.belowMin;
      byLetter.set(mapped.letter, entry);
      for (const th of breakFill(mapped.fill)) accumulateBoards(fillMap, th, fracArea);
      const cx = cell.x + cell.w / 2;
      const cy = cell.y + cell.h / 2;
      const centerInside = pointInRoof(project, cx, cy) && !pointInCurb(project, cx, cy);
      const labelX = centerInside ? cx : samples[0][0];
      const labelY = centerInside ? cy : samples[0][1];
      cells.push({
        ...cell,
        area: fracArea,
        frac,
        letter: mapped.letter,
        fill: mapped.fill,
        thin,
        thick,
        cut,
        belowMin: mapped.belowMin,
        labelX,
        labelY,
        showLabel: centerInside || frac > 0.45,
        totalCenter: totalThicknessAt(project, layout, labelX, labelY),
      });
    });
  }

  const panels = [...byLetter.values()]
    .map((row) => {
      const avg = (row.panel.min + row.panel.max) / 2;
      const order = orderQty(row.net, waste);
      return {
        letter: row.letter,
        min: row.panel.min,
        max: row.panel.max,
        avg,
        perBundle: row.panel.perBundle || null,
        net: row.net,
        order,
        bundles: row.panel.perBundle ? Math.ceil(order / row.panel.perBundle) : null,
        netBoardFeet: row.net * panelArea * avg,
        orderBoardFeet: order * panelArea * avg,
        belowMin: row.belowMin,
      };
    })
    .sort((a, b) => a.min - b.min || a.letter.localeCompare(b.letter));

  const fillBoards = boardsFromMap(fillMap, waste, panelArea);
  const baseMap = new Map();
  for (const th of project.design.baseLayers) accumulateBoards(baseMap, th, area);
  const baseBoards = boardsFromMap(baseMap, waste, panelArea);

  const step = 0.5;
  const fieldInt = integrate(project, layout, step, (x, y) => fieldThicknessAt(project, x, y));
  const overInt = integrate(project, layout, step, (x, y) => overlayAt(project, layout, x, y));
  const totalInt = integrate(project, layout, step, (x, y) => totalThicknessAt(project, layout, x, y));
  const avgThickness = totalInt.area > 0 ? totalInt.sum / totalInt.area : 0;
  const base = baseThickness(project);
  const fieldBoardFeet = fieldInt.sum;
  const cricketNetBf = overInt.sum;
  const baseBoardFeet = base * area;
  const designBoardFeet = totalInt.sum;

  const highPoints = findHighPoints(project, layout);
  let maxThickness = 0;
  let maxAt = null;
  for (const p of highPoints) {
    if (p.t > maxThickness) {
      maxThickness = p.t;
      maxAt = p;
    }
  }
  // Catch a peak the coarse high-point grid stepped over.
  const fine = integrate(project, layout, 2, (x, y) => {
    const t = totalThicknessAt(project, layout, x, y);
    if (t != null && t > maxThickness) {
      maxThickness = t;
      maxAt = { x, y, t, role: "high" };
    }
    return t;
  });
  void fine;

  const perimeterHits = [];
  for (const s of project.sections) {
    const edges = [
      [s.x, s.y, s.x + s.w, s.y],
      [s.x + s.w, s.y, s.x + s.w, s.y + s.h],
      [s.x, s.y + s.h, s.x + s.w, s.y + s.h],
      [s.x, s.y, s.x, s.y + s.h],
    ];
    for (const e of edges) {
      perimeterHits.push(maxAlong(project, layout, e[0], e[1], e[2], e[3], (x, y) => isExteriorPerimeter(project, x, y)));
    }
  }
  const maxPerimeter = maxOf(perimeterHits);

  const curbHits = [];
  for (const c of project.curbs) {
    const edges = [
      [c.x, c.y, c.x + c.w, c.y],
      [c.x + c.w, c.y, c.x + c.w, c.y + c.h],
      [c.x, c.y + c.h, c.x + c.w, c.y + c.h],
      [c.x, c.y, c.x, c.y + c.h],
    ];
    for (const e of edges) curbHits.push(maxAlong(project, layout, e[0], e[1], e[2], e[3]));
  }
  const maxCurbEdge = maxOf(curbHits);

  if (maxThickness > 12) {
    warnings.push(
      `High point is ${maxThickness.toFixed(2)} in. Check parapet, edge metal, door sills, and curb heights before promising this slope.`,
    );
  }
  if (modules > 0 && cutModules / modules > 0.35 && waste < 10) {
    warnings.push("A lot of modules are cut at valleys or ridges. Ten percent waste is a safer planning number.");
  }

  const cricketSystem = closestSystem(cSlope);
  const cricket = summarizeCrickets(project, layout, cSlope, cricketSystem, waste, panelArea);

  const nominalOrderBoardFeet =
    panels.reduce((s, p) => s + p.orderBoardFeet, 0) +
    fillBoards.reduce((s, b) => s + b.orderBoardFeet, 0) +
    baseBoards.reduce((s, b) => s + b.orderBoardFeet, 0) +
    cricket.orderBoardFeet;

  const arrows = slopeArrows(project, layout);

  return {
    project,
    system,
    warnings: uniqueStrings(warnings),
    area,
    squares,
    base,
    minDesign: project.design.minThickness + base,
    maxThickness,
    maxAt,
    avgThickness,
    avgR: avgThickness * project.design.rPerInch,
    rAtDrain: (project.design.minThickness + base) * project.design.rPerInch,
    rAtHigh: maxThickness * project.design.rPerInch,
    maxHigh: maxAt,
    maxPerimeter,
    maxCurbEdge,
    highPoints,
    layout,
    arrows,
    cells,
    panels,
    cutModules,
    modules,
    fillBoards,
    baseBoards,
    cricket,
    cricketSlope: cSlope,
    designBoardFeet,
    fieldBoardFeet,
    baseBoardFeet,
    cricketBoardFeet: cricketNetBf,
    nominalOrderBoardFeet,
    panelArea,
  };
}

function summarizeCrickets(project, layout, cSlope, cricketSystem, waste, panelArea) {
  const items = [];
  for (const s of layout.saddles) {
    const add = project.design.buildSaddles ? cSlope * s.inradius : 0;
    const area = saddleAreaOnRoof(project, s);
    const avg = averageOverlay(project, layout, s, "saddle");
    items.push({
      kind: "saddle",
      id: s.id,
      name: `Saddle ${s.aName}–${s.bName}`,
      length: s.L,
      width: s.W,
      lw: s.L / s.W,
      peak: add,
      avg,
      area,
      boardFeet: avg * area,
    });
  }
  for (const c of layout.crickets) {
    const area = cricketAreaOnRoof(project, c);
    const avg = averageOverlay(project, layout, c, "cricket");
    items.push({
      kind: "cricket",
      id: c.id,
      name: `Cricket at ${c.name}`,
      length: c.length,
      width: c.width,
      lw: c.lw,
      face: c.face,
      peak: c.H,
      avg,
      area,
      boardFeet: avg * area,
    });
  }
  const letterArea = new Map();
  let fillBf = 0;
  if (cricketSystem && (project.design.buildSaddles || project.design.buildCrickets)) {
    const box = boundsOf(project.sections);
    const step = 1;
    for (let y = box.minY + step / 2; y < box.maxY; y += step) {
      for (let x = box.minX + step / 2; x < box.maxX; x += step) {
        const add = overlayAt(project, layout, x, y);
        if (!(add > 0.05)) continue;
        const cell = { x: x - step / 2, y: y - step / 2, w: step, h: step };
        const a = cellRoofArea(project, cell);
        if (a <= 0) continue;
        if (add + 1e-6 < cricketSystem.panels[0].min) {
          fillBf += add * a;
          continue;
        }
        const mapped = mapTaperToPanel(cricketSystem, add);
        letterArea.set(mapped.letter, (letterArea.get(mapped.letter) || 0) + a);
        for (const th of breakFill(mapped.fill)) fillBf += th * a;
      }
    }
  }
  const panels = [];
  let panelOrderBf = 0;
  if (cricketSystem) {
    for (const panel of cricketSystem.panels) {
      const sqft = letterArea.get(panel.letter) || 0;
      if (sqft <= 0) continue;
      const net = sqft / panelArea;
      const order = orderQty(net, waste);
      const avg = (panel.min + panel.max) / 2;
      const orderBoardFeet = order * panelArea * avg;
      panelOrderBf += orderBoardFeet;
      panels.push({
        letter: panel.letter,
        min: panel.min,
        max: panel.max,
        net,
        order,
        orderBoardFeet,
        perBundle: panel.perBundle || null,
        bundles: panel.perBundle ? Math.ceil(order / panel.perBundle) : null,
      });
    }
  }
  const netBoardFeet = items.reduce((s, it) => s + it.boardFeet, 0);
  const orderBoardFeet = panelOrderBf > 0 ? panelOrderBf + fillBf * (1 + waste / 100) : netBoardFeet * (1 + waste / 100);
  return {
    slope: cSlope,
    system: cricketSystem,
    items,
    panels,
    fillBoardFeet: fillBf,
    netBoardFeet,
    netArea: items.reduce((s, it) => s + it.area, 0),
    orderBoardFeet,
  };
}

function saddleAreaOnRoof(project, s) {
  // Sample the diamond. Good enough for a schedule line; board feet use the integrator.
  return sampleFeatureArea(project, (x, y) => pointInSaddle(s, x, y));
}

function cricketAreaOnRoof(project, c) {
  return sampleFeatureArea(project, (x, y) => cricketAddAt(c, x, y) > 0.02 || pointInTriangle(x, y, c.c1, c.m, c.apex) || pointInTriangle(x, y, c.c2, c.m, c.apex));
}

function pointInTriangle(x, y, a, b, c) {
  const bary = barycentric(x, y, a, b, c);
  if (!bary) return false;
  return bary.u >= -1e-4 && bary.v >= -1e-4 && bary.w >= -1e-4;
}

function sampleFeatureArea(project, inside) {
  const box = boundsOf(project.sections);
  if (!box) return 0;
  const step = 0.5;
  let area = 0;
  for (let y = box.minY + step / 2; y < box.maxY; y += step) {
    for (let x = box.minX + step / 2; x < box.maxX; x += step) {
      if (!inside(x, y)) continue;
      if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) continue;
      area += step * step;
    }
  }
  return area;
}

function averageOverlay(project, layout, feature, kind) {
  const box = boundsOf(project.sections);
  const step = 0.5;
  let area = 0;
  let sum = 0;
  const hit = (x, y) => (kind === "saddle" ? pointInSaddle(feature, x, y) : cricketAddAt(feature, x, y) > 0 || pointInTriangle(x, y, feature.c1, feature.m, feature.apex) || pointInTriangle(x, y, feature.c2, feature.m, feature.apex));
  for (let y = box.minY + step / 2; y < box.maxY; y += step) {
    for (let x = box.minX + step / 2; x < box.maxX; x += step) {
      if (!hit(x, y)) continue;
      if (!pointInRoof(project, x, y) || pointInCurb(project, x, y)) continue;
      const add = overlayAt(project, layout, x, y);
      // For a saddle, overlayAt is the max of all overlays. Use this feature only.
      const own = kind === "saddle" ? cricketSlopeOf(project.design) * saddleInset(feature, x, y) : cricketAddAt(feature, x, y);
      area += step * step;
      sum += own * step * step;
    }
  }
  return area > 0 ? sum / area : 0;
}

function uniqueStrings(list) {
  const out = [];
  for (const item of list) if (item && !out.includes(item)) out.push(item);
  return out;
}

export function longestLine(lines) {
  let best = null;
  let bestLen = 0;
  for (const pts of lines || []) {
    const len = polylineLength(pts);
    if (len > bestLen) {
      bestLen = len;
      best = pts;
    }
  }
  return best;
}

export function takeoffCsv(result) {
  const p = result.project;
  const lines = [];
  const push = (cols) => lines.push(cols.map(csvCell).join(","));
  push(["Taper Plan takeoff"]);
  push(["Project", p.name]);
  push(["Slope (in/ft)", p.design.slope]);
  push(["Panel system", result.system ? result.system.name : ""]);
  push(["Minimum at drain (in)", result.minDesign]);
  push(["Cricket slope (in/ft)", result.cricketSlope]);
  push(["Waste percent", p.design.wastePct]);
  push(["R per inch", p.design.rPerInch]);
  push(["Roof area (sq ft)", round3(result.area)]);
  push(["Squares", round3(result.squares)]);
  push(["Average thickness (in)", round3(result.avgThickness)]);
  push(["Average R", round3(result.avgR)]);
  push(["Max thickness (in)", round3(result.maxThickness)]);
  push(["Max perimeter thickness (in)", result.maxPerimeter ? round3(result.maxPerimeter.t) : ""]);
  push(["Max curb-edge thickness (in)", result.maxCurbEdge ? round3(result.maxCurbEdge.t) : ""]);
  push(["Design board feet", round3(result.designBoardFeet)]);
  push([]);
  push(["Type", "Item", "Net qty", "Order qty", "Unit", "Board feet (order)", "Notes"]);
  for (const row of result.panels) {
    push([
      "Taper panel",
      `${row.letter} (${row.min}"–${row.max}")`,
      round3(row.net),
      row.order,
      "panels",
      round3(row.orderBoardFeet),
      row.bundles ? `${row.bundles} bundles @ ${row.perBundle}` : "",
    ]);
  }
  for (const row of result.fillBoards) {
    push([
      "Flat fill under taper",
      `${row.thickness}"`,
      round3(row.netSheets),
      row.orderSheets,
      "boards",
      round3(row.orderBoardFeet),
      "Repeat fill where the series starts over",
    ]);
  }
  for (const row of result.baseBoards) {
    push([
      "Base layer",
      `${row.thickness}"`,
      round3(row.netSheets),
      row.orderSheets,
      "boards",
      round3(row.orderBoardFeet),
      "Constant under the whole roof",
    ]);
  }
  for (const item of result.cricket.items) {
    push([
      item.kind === "saddle" ? "Saddle overlay" : "Cricket overlay",
      item.name,
      round3(item.area),
      "",
      "sq ft",
      round3(item.boardFeet * (1 + p.design.wastePct / 100)),
      `peak ${round3(item.peak)} in, avg ${round3(item.avg)} in, ${round3(item.length)} ft × ${round3(item.width)} ft`,
    ]);
  }
  for (const row of result.cricket.panels) {
    push([
      "Cricket panel",
      row.letter,
      round3(row.net),
      row.order,
      "panels",
      round3(row.orderBoardFeet),
      result.cricket.system ? result.cricket.system.name : "",
    ]);
  }
  push([]);
  push(["Planning estimate only. Check against the manufacturer tapered layout before ordering."]);
  return lines.join("\n");
}

function csvCell(value) {
  const s = value == null ? "" : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function round3(n) {
  if (!Number.isFinite(n)) return "";
  return Math.round(n * 1000) / 1000;
}
