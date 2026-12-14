import { FIELD_SLOPES, systemsForSlope } from "./panel-series.js";
import { formatFeet, formatInches, formatInchesShort, formatNumber, slopeLabel } from "./format.js";
import {
  analyze,
  boundsOf,
  distToSegment,
  normalizeProject,
  takeoffCsv,
} from "./engine.js";
import { sampleProject } from "./sample.js";

const STORE = "taperplan.v1";
const CURRENT = "taperplan.v1.current";

const svg = document.getElementById("plan");
const stage = document.getElementById("stage");
let world;

let project = loadCurrent();
let result = analyze(project);
let undoStack = [];
let futureStack = [];
const ui = {
  tool: "select",
  selection: null,
  mode: "letters",
  page: "plan",
  view: null,
  drag: null,
  pointers: new Map(),
  pinch: null,
  edgeAnchor: null,
};

const ns = "http://www.w3.org/2000/svg";

function loadCurrent() {
  try {
    const raw = localStorage.getItem(CURRENT);
    if (raw) return normalizeProject(JSON.parse(raw));
  } catch {
    /* fresh start */
  }
  return normalizeProject(sampleProject());
}

function persist() {
  try {
    localStorage.setItem(CURRENT, JSON.stringify(project));
  } catch {
    /* private mode */
  }
}

function readLibrary() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}");
  } catch {
    return {};
  }
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function recompute() {
  result = analyze(project);
  if (project.design.seriesId !== result.project.design.seriesId) {
    project.design.seriesId = result.project.design.seriesId;
  }
}

function commit() {
  undoStack.push(JSON.stringify(project));
  if (undoStack.length > 40) undoStack.shift();
  futureStack = [];
  persist();
  recompute();
  render();
}

function mutate(fn) {
  undoStack.push(JSON.stringify(project));
  if (undoStack.length > 40) undoStack.shift();
  futureStack = [];
  fn();
  persist();
  recompute();
  render();
}

function undo() {
  if (!undoStack.length) return;
  futureStack.push(JSON.stringify(project));
  project = normalizeProject(JSON.parse(undoStack.pop()));
  persist();
  recompute();
  render();
}

function redo() {
  if (!futureStack.length) return;
  undoStack.push(JSON.stringify(project));
  project = normalizeProject(JSON.parse(futureStack.pop()));
  persist();
  recompute();
  render();
}

function fitView() {
  const b = boundsOf(project.sections) || { minX: 0, minY: 0, maxX: 60, maxY: 40, w: 60, h: 40 };
  const narrow = window.innerWidth < 900;
  const pad = narrow ? Math.max(8, Math.max(b.w, b.h) * 0.08) : Math.max(10, Math.max(b.w, b.h) * 0.18);
  ui.view = { x: b.minX - pad, y: b.minY - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
}

function selectedObject() {
  if (!ui.selection) return null;
  const { type, id } = ui.selection;
  const list = {
    section: project.sections,
    drain: project.drains,
    scupper: project.scuppers,
    edge: project.lowEdges,
    curb: project.curbs,
  }[type];
  return list?.find((item) => item.id === id) || null;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function snap(v) {
  const step = project.design.snap || 0;
  if (!step) return Math.round(v * 100) / 100;
  return Math.round(v / step) * step;
}

function clientToRoof(ev) {
  if (!world) return { x: 0, y: 0 };
  const pt = svg.createSVGPoint();
  pt.x = ev.clientX;
  pt.y = ev.clientY;
  const ctm = world.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

function fieldRange() {
  let max = result.minDesign || 0;
  for (const cell of result.cells) max = Math.max(max, cell.thin + result.base);
  return { min: result.minDesign || 0, max };
}

function heat(t, range) {
  const tMin = range?.min ?? (result.minDesign || 0);
  const tMax = Math.max(range?.max ?? (result.maxThickness || tMin + 1), tMin + 0.25);
  const u = t == null ? 0 : Math.max(0, Math.min(1, (t - tMin) / (tMax - tMin)));
  const stops = [
    [0, [244, 236, 214]],
    [0.4, [230, 190, 128]],
    [0.7, [184, 92, 48]],
    [1, [92, 36, 18]],
  ];
  let i = 0;
  while (i < stops.length - 2 && u > stops[i + 1][0]) i++;
  const [a, ca] = stops[i];
  const [b, cb] = stops[i + 1];
  const f = b === a ? 0 : (u - a) / (b - a);
  const rgb = ca.map((c, k) => Math.round(c + (cb[k] - c) * f));
  return {
    fill: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
    text: u > 0.62 ? "#fffaf3" : "#241c16",
  };
}

function el(name, attrs = {}, parent = world) {
  const node = document.createElementNS(ns, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  parent.appendChild(node);
  return node;
}

function uprightText(x, y, text, attrs = {}) {
  const g = el("g", { transform: `translate(${x} ${y}) scale(1 -1)` });
  const paint = {
    "text-anchor": "middle",
    "dominant-baseline": "central",
    "paint-order": "stroke",
    stroke: "#f7f3ea",
    "stroke-width": attrs["font-size"] ? Number(attrs["font-size"]) * 0.16 : 0.22,
    "stroke-linejoin": "round",
    ...attrs,
  };
  el("text", paint, g).textContent = text;
  return g;
}

function renderPlan() {
  const v = ui.view;
  svg.setAttribute("viewBox", `${v.x} ${-(v.y + v.h)} ${v.w} ${v.h}`);
  svg.replaceChildren();
  const defs = el("defs", {}, svg);
  const hatch = el("pattern", { id: "hatch", width: "1.2", height: "1.2", patternUnits: "userSpaceOnUse" }, defs);
  el("path", { d: "M0 1.2 L1.2 0", stroke: "#241c16", "stroke-width": "0.08", opacity: "0.45" }, hatch);
  world = el("g", { id: "world", transform: "scale(1 -1)" }, svg);

  const b = boundsOf(project.sections);
  drawGrid();
  if (b) {
    const clip = el("clipPath", { id: "roofClip" }, defs);
    for (const s of project.sections) el("rect", { x: s.x, y: s.y, width: s.w, height: s.h }, clip);
    const cells = el("g", { "clip-path": "url(#roofClip)" });
    for (const cell of result.cells) {
      const shown = ui.mode === "letters" ? cell.thin + result.base : (cell.totalCenter ?? cell.thin + result.base);
      const color = heat(shown, ui.mode === "letters" ? fieldRange() : null);
      el("rect", {
        x: cell.x,
        y: cell.y,
        width: cell.w,
        height: cell.h,
        fill: color.fill,
        stroke: cell.cut ? "#9a3d22" : "rgba(36,28,22,0.18)",
        "stroke-width": cell.cut ? 0.12 : 0.04,
        "stroke-dasharray": cell.cut ? "0.25 0.18" : null,
      }, cells);
      if (!cell.showLabel) continue;
      const label = ui.mode === "letters" ? cell.letter : formatInchesShort(cell.totalCenter ?? cell.thin);
      const g = uprightText(cell.labelX, cell.labelY - (cell.fill ? 0.35 : 0), label, {
        fill: color.text,
        "font-size": ui.mode === "letters" ? 1.7 : 1.15,
        "font-family": "Avenir Next, Segoe UI, sans-serif",
        "font-weight": "650",
      });
      cells.appendChild(g);
      if (ui.mode === "letters" && cell.fill > 0) {
        const sub = uprightText(cell.labelX, cell.labelY - 1.7, `+${trimNum(cell.fill)}"`, {
          fill: color.text,
          "font-size": 0.85,
          "font-family": "Avenir Next, Segoe UI, sans-serif",
        });
        cells.appendChild(sub);
      }
    }
  }

  for (const s of project.sections) {
    el("rect", {
      x: s.x, y: s.y, width: s.w, height: s.h,
      fill: "none",
      stroke: selected("section", s.id) ? "#9a3d22" : "#241c16",
      "stroke-width": selected("section", s.id) ? 0.35 : 0.18,
    });
    drawDimension(s.x, s.y - 5, s.x + s.w, s.y - 5, formatFeet(s.w));
    drawDimension(s.x - 5.5, s.y, s.x - 5.5, s.y + s.h, formatFeet(s.h));
  }

  if (result.layout) {
    for (const s of result.layout.saddles) {
      el("polygon", {
        points: s.verts.map((p) => `${p.x},${p.y}`).join(" "),
        fill: "rgba(154,61,34,0.13)",
        stroke: "#9a3d22",
        "stroke-width": 0.12,
      });
      uprightText(s.mx, s.my + 1.6, "Saddle", {
        fill: "#9a3d22",
        "font-size": 1.3,
        "font-family": "Palatino, Georgia, serif",
      });
    }
    for (const c of result.layout.crickets) {
      el("polygon", {
        points: `${c.c1.x},${c.c1.y} ${c.c2.x},${c.c2.y} ${c.apex.x},${c.apex.y}`,
        fill: "rgba(29,107,69,0.16)",
        stroke: "#1d6b45",
        "stroke-width": 0.12,
      });
      const lx = (c.m.x + c.apex.x) / 2;
      const ly = (c.m.y + c.apex.y) / 2;
      uprightText(lx, ly, "Cricket", {
        fill: "#1d6b45",
        "font-size": 1.15,
        "font-family": "Palatino, Georgia, serif",
      });
    }
    for (const valley of result.layout.valleys) drawPoly(valley.pts, "#1d6b45", "0.35 0.28", 0.1);
    for (const ridge of result.layout.ridges) drawPoly(ridge, "#9a3d22", null, 0.16);
    for (const hip of result.layout.hips) drawPoly(hip, "#9a3d22", "0.22 0.18", 0.1);
    if (result.layout.ridges[0]) labelLine(result.layout.ridges[0], "Ridge", "#9a3d22");
  }

  for (const edge of project.lowEdges) {
    el("line", {
      x1: edge.x1, y1: edge.y1, x2: edge.x2, y2: edge.y2,
      stroke: "#1a3f66",
      "stroke-width": selected("edge", edge.id) ? 0.55 : 0.35,
      "stroke-linecap": "round",
    });
  }

  for (const curb of project.curbs) {
    el("rect", {
      x: curb.x, y: curb.y, width: curb.w, height: curb.h,
      fill: "#f4efe4",
      stroke: selected("curb", curb.id) ? "#9a3d22" : "#241c16",
      "stroke-width": 0.16,
    });
    el("rect", { x: curb.x, y: curb.y, width: curb.w, height: curb.h, fill: "url(#hatch)" });
    uprightText(curb.x + curb.w / 2, curb.y + curb.h / 2, curb.name || "Curb", {
      "font-size": Math.min(1.4, curb.h * 0.45),
      "font-family": "Avenir Next, Segoe UI, sans-serif",
    });
  }

  for (const d of project.drains) {
    if (d.sumpSize > 0) {
      el("rect", {
        x: d.x - d.sumpSize / 2,
        y: d.y - d.sumpSize / 2,
        width: d.sumpSize,
        height: d.sumpSize,
        fill: "none",
        stroke: "#1a3f66",
        "stroke-width": 0.08,
        "stroke-dasharray": "0.2 0.15",
      });
    }
    el("circle", {
      cx: d.x, cy: d.y, r: 0.85,
      fill: "#f7f3ea",
      stroke: "#1a3f66",
      "stroke-width": selected("drain", d.id) ? 0.28 : 0.14,
    });
    el("circle", { cx: d.x, cy: d.y, r: 0.28, fill: "#1a3f66" });
    uprightText(d.x, d.y - 1.7, d.name || "D", {
      fill: "#1a3f66",
      "font-size": 1.2,
      "font-weight": "700",
      "font-family": "Avenir Next, Segoe UI, sans-serif",
    });
  }

  for (const s of project.scuppers) {
    const g = el("g", { transform: `translate(${s.x} ${s.y})` });
    el("polygon", { points: "-0.7,-0.55 0.7,-0.55 0,0.7", fill: "#1a3f66" }, g);
    uprightText(s.x, s.y + 1.5, s.name || "S", {
      fill: "#1a3f66",
      "font-size": 1.15,
      "font-family": "Avenir Next, Segoe UI, sans-serif",
    });
  }

  for (const arrow of result.arrows || []) {
    const len = 3.1;
    const x2 = arrow.x + arrow.dx * len;
    const y2 = arrow.y + arrow.dy * len;
    el("line", {
      x1: arrow.x, y1: arrow.y, x2, y2,
      stroke: "#241c16",
      "stroke-width": 0.08,
      opacity: "0.55",
    });
    const hx = x2 - arrow.dx * 0.7;
    const hy = y2 - arrow.dy * 0.7;
    const px = -arrow.dy * 0.28;
    const py = arrow.dx * 0.28;
    el("polygon", {
      points: `${x2},${y2} ${hx + px},${hy + py} ${hx - px},${hy - py}`,
      fill: "#241c16",
      opacity: "0.55",
    });
  }

  for (const hp of result.highPoints || []) {
    const bnds = boundsOf(project.sections);
    let ox = 5;
    let oy = 4;
    if (bnds && hp.role !== "saddle") {
      const cx = (bnds.minX + bnds.maxX) / 2;
      const cy = (bnds.minY + bnds.maxY) / 2;
      const dx = hp.x - cx;
      const dy = hp.y - cy;
      const mag = Math.hypot(dx, dy) || 1;
      ox = (dx / mag) * 7;
      oy = (dy / mag) * 6;
    }
    el("line", {
      x1: hp.x, y1: hp.y, x2: hp.x + ox, y2: hp.y + oy,
      stroke: "#241c16",
      "stroke-width": 0.06,
    });
    const g = el("g", { transform: `translate(${hp.x + ox} ${hp.y + oy}) scale(1 -1)` });
    el("rect", { x: -3.3, y: -0.95, width: 6.6, height: 1.9, rx: 0.3, fill: "#241c16" }, g);
    el("text", {
      "text-anchor": "middle",
      "dominant-baseline": "central",
      fill: "#f6f0e6",
      "font-size": 1.05,
      "font-family": "Avenir Next, Segoe UI, sans-serif",
    }, g).textContent = formatInchesShort(hp.t);
  }

  if (ui.drag?.kind === "new-rect") {
    const r = draftRect(ui.drag);
    el("rect", {
      x: r.x, y: r.y, width: r.w, height: r.h,
      fill: "rgba(154,61,34,0.12)",
      stroke: "#9a3d22",
      "stroke-dasharray": "0.4 0.3",
      "stroke-width": 0.15,
    });
  }
  if (ui.edgeAnchor) {
    uprightText(ui.edgeAnchor.x, ui.edgeAnchor.y, "Start", { "font-size": 1.1, fill: "#1a3f66" });
  }
  if (selectedObject() && (ui.selection.type === "section" || ui.selection.type === "curb")) {
    const o = selectedObject();
    for (const [cx, cy, corner] of [
      [o.x, o.y, "sw"],
      [o.x + o.w, o.y, "se"],
      [o.x, o.y + o.h, "nw"],
      [o.x + o.w, o.y + o.h, "ne"],
    ]) {
      el("rect", {
        x: cx - 0.55, y: cy - 0.55, width: 1.1, height: 1.1,
        fill: "#fff",
        stroke: "#9a3d22",
        "stroke-width": 0.1,
        "data-handle": corner,
      });
    }
  }

  document.getElementById("empty-plan").hidden = project.sections.length > 0;
  renderLegend();
  renderChips();
  updateScale();
}

function trimNum(n) {
  return Number(n.toFixed(2)).toString();
}

function selected(type, id) {
  return ui.selection && ui.selection.type === type && ui.selection.id === id;
}

function drawPoly(pts, stroke, dash, width) {
  if (!pts || pts.length < 2) return;
  el("polyline", {
    points: pts.map((p) => `${p.x},${p.y}`).join(" "),
    fill: "none",
    stroke,
    "stroke-width": width,
    "stroke-dasharray": dash,
    "stroke-linejoin": "round",
    "stroke-linecap": "round",
  });
}

function labelLine(pts, text, fill) {
  if (!pts || pts.length < 2) return;
  const mid = pts[Math.floor(pts.length / 2)];
  uprightText(mid.x, mid.y, text, {
    fill,
    "font-size": 1.15,
    "font-family": "Palatino, Georgia, serif",
  });
}

function drawDimension(x1, y1, x2, y2, text) {
  el("line", { x1, y1, x2, y2, stroke: "#6e6256", "stroke-width": 0.06 });
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  uprightText(mx, my, text, {
    fill: "#6e6256",
    "font-size": 1.15,
    "font-family": "Avenir Next, Segoe UI, sans-serif",
  });
}

function drawGrid() {
  const v = ui.view;
  const x0 = Math.floor(v.x);
  const x1 = Math.ceil(v.x + v.w);
  const y0 = Math.floor(v.y);
  const y1 = Math.ceil(v.y + v.h);
  for (let x = x0; x <= x1; x++) {
    const major = x % 4 === 0;
    el("line", {
      x1: x, y1: y0, x2: x, y2: y1,
      stroke: major ? "rgba(36,28,22,0.16)" : "rgba(36,28,22,0.06)",
      "stroke-width": major ? 0.06 : 0.03,
    });
  }
  for (let y = y0; y <= y1; y++) {
    const major = y % 4 === 0;
    el("line", {
      x1: x0, y1: y, x2: x1, y2: y,
      stroke: major ? "rgba(36,28,22,0.16)" : "rgba(36,28,22,0.06)",
      "stroke-width": major ? 0.06 : 0.03,
    });
  }
}

function renderLegend() {
  const range = ui.mode === "letters"
    ? fieldRange()
    : { min: result.minDesign || 0, max: result.maxThickness || 0 };
  document.getElementById("legend").innerHTML = `
    <h3>${ui.mode === "letters" ? "Field thickness" : "Total thickness"}</h3>
    <div class="bar"></div>
    <div class="bar-labels"><span>${esc(formatInchesShort(range.min))}</span><span>${esc(formatInchesShort(range.max))}</span></div>
    <div class="swatches">
      <div><i class="swatch valley"></i> Valley</div>
      <div><i class="swatch ridge"></i> Ridge</div>
      <div><i class="swatch hip"></i> Hip</div>
      <div><i class="swatch drain"></i> Drain</div>
    </div>`;
}

function renderChips() {
  const root = document.getElementById("chips");
  const max = result.maxThickness ? formatInchesShort(result.maxThickness) : "—";
  const edge = result.maxPerimeter ? formatInchesShort(result.maxPerimeter.t) : "—";
  root.innerHTML = `
    <div class="chip-stat"><span>High point</span><strong>${esc(max)}</strong></div>
    <div class="chip-stat"><span>Edge</span><strong>${esc(edge)}</strong></div>
    <div class="chip-stat"><span>Squares</span><strong>${esc(formatNumber(result.squares, 2))}</strong></div>
    <div class="chip-stat"><span>Avg R</span><strong>${esc(formatNumber(result.avgR, 1))}</strong></div>`;
}

function updateScale() {
  const pxPerFt = svg.clientWidth / ui.view.w;
  let ft = 20;
  if (pxPerFt * 10 >= 70 && pxPerFt * 10 <= 180) ft = 10;
  else if (pxPerFt * 20 < 60) ft = 40;
  if (pxPerFt * ft < 36) ft = Math.max(10, Math.round(80 / Math.max(pxPerFt, 0.2) / 10) * 10);
  document.getElementById("scale-rule").style.width = `${Math.max(36, pxPerFt * ft)}px`;
  document.getElementById("scale-label").textContent = formatFeet(ft);
}

function renderWarnings() {
  const root = document.getElementById("warnings");
  root.innerHTML = (result.warnings || []).map((w) => `<div class="warn">${esc(w)}</div>`).join("");
}

function renderBuild() {
  const active = document.activeElement;
  const focusId = active && document.getElementById("build-root")?.contains(active) ? active.id : null;
  const sel = focusId && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
  const root = document.getElementById("build-root");
  root.innerHTML = `
    ${group("Sections", project.sections.length, sectionList())}
    ${group("Drains", project.drains.length, drainList())}
    ${group("Scuppers", project.scuppers.length, scupperList())}
    ${group("Low edges", project.lowEdges.length, edgeList())}
    ${group("Curbs", project.curbs.length, curbList())}
    <div class="row">
      <label class="field">Snap
        <select id="snap">
          <option value="1" ${project.design.snap === 1 ? "selected" : ""}>1 ft</option>
          <option value="0.5" ${project.design.snap === 0.5 ? "selected" : ""}>6 in</option>
          <option value="0" ${!project.design.snap ? "selected" : ""}>Off</option>
        </select>
      </label>
      <label class="field">Saved jobs
        <select id="library">${libraryOptions()}</select>
      </label>
    </div>
    <div class="row">
      <button type="button" class="ghost" id="lib-load" style="border:1px solid var(--line);border-radius:8px;background:#fff">Open saved</button>
      <button type="button" class="ghost" id="lib-delete" style="border:1px solid var(--line);border-radius:8px;background:#fff">Delete saved</button>
    </div>
    <div class="row">
      <button type="button" class="ghost" id="btn-json" style="border:1px solid var(--line);border-radius:8px;background:#fff">Download project</button>
      <label class="ghost" style="border:1px solid var(--line);border-radius:8px;background:#fff;display:grid;place-items:center">Upload project
        <input id="upload-json" type="file" accept="application/json,.json" hidden>
      </label>
    </div>`;
  if (focusId) {
    const elFocus = document.getElementById(focusId);
    if (elFocus) {
      elFocus.focus();
      if (sel && elFocus.setSelectionRange) elFocus.setSelectionRange(sel[0], sel[1]);
    }
  }
}

function group(title, count, body) {
  return `<details open><summary>${esc(title)} <span>${count}</span></summary><div class="body">${body}</div></details>`;
}

function sectionList() {
  if (!project.sections.length) return `<p class="hint">No sections yet. Choose Roof and drag a rectangle.</p>`;
  return project.sections.map((s) => objectCard("section", s, `${esc(s.name)}`, `${formatFeet(s.w)} × ${formatFeet(s.h)}`, `
    ${field("section", s, "name", "Name", s.name, "text")}
    <div class="row">
      ${field("section", s, "x", "X", s.x)}
      ${field("section", s, "y", "Y", s.y)}
    </div>
    <div class="row">
      ${field("section", s, "w", "Width", s.w)}
      ${field("section", s, "h", "Length", s.h)}
    </div>`)).join("");
}

function drainList() {
  if (!project.drains.length) return `<p class="hint">No drains. Choose Drain and tap the plan.</p>`;
  return project.drains.map((d) => objectCard("drain", d, esc(d.name), `${formatFeet(d.x)}, ${formatFeet(d.y)} · sump ${formatFeet(d.sumpSize)} × ${formatInchesShort(d.sumpDepth)}`, `
    <div class="row">
      ${field("drain", d, "x", "X", d.x)}
      ${field("drain", d, "y", "Y", d.y)}
    </div>
    <div class="row">
      ${field("drain", d, "sumpSize", "Sump size (ft)", d.sumpSize)}
      ${field("drain", d, "sumpDepth", "Sump depth (in)", d.sumpDepth, "number", "0.125")}
    </div>`)).join("");
}

function scupperList() {
  if (!project.scuppers.length) return `<p class="hint">Scuppers are point lows, usually on a wall.</p>`;
  return project.scuppers.map((s) => objectCard("scupper", s, esc(s.name), `${formatFeet(s.x)}, ${formatFeet(s.y)}`, `
    <div class="row">
      ${field("scupper", s, "x", "X", s.x)}
      ${field("scupper", s, "y", "Y", s.y)}
    </div>`)).join("");
}

function edgeList() {
  if (!project.lowEdges.length) return `<p class="hint">A gutter or low edge is the zero line for one-way slope. Tap a roof edge, or pick two points.</p>`;
  return project.lowEdges.map((e) => objectCard("edge", e, esc(e.name), `${formatFeet(Math.hypot(e.x2 - e.x1, e.y2 - e.y1))}`, `
    <div class="row">
      ${field("edge", e, "x1", "X1", e.x1)}
      ${field("edge", e, "y1", "Y1", e.y1)}
    </div>
    <div class="row">
      ${field("edge", e, "x2", "X2", e.x2)}
      ${field("edge", e, "y2", "Y2", e.y2)}
    </div>`)).join("");
}

function curbList() {
  if (!project.curbs.length) return `<p class="hint">Curbs and RTUs get a cricket on the upslope side.</p>`;
  return project.curbs.map((c) => objectCard("curb", c, esc(c.name), `${formatFeet(c.w)} × ${formatFeet(c.h)}`, `
    ${field("curb", c, "name", "Name", c.name, "text")}
    <div class="row">
      ${field("curb", c, "x", "X", c.x)}
      ${field("curb", c, "y", "Y", c.y)}
    </div>
    <div class="row">
      ${field("curb", c, "w", "Width", c.w)}
      ${field("curb", c, "h", "Length", c.h)}
    </div>`)).join("");
}

function objectCard(type, obj, title, sub, fields) {
  const on = selected(type, obj.id) ? "active" : "";
  return `<div class="item ${on}" data-select="${type}" data-id="${esc(obj.id)}">
    <div><strong>${title}</strong><small>${esc(sub)}</small></div>
    <button type="button" class="danger" data-delete="${type}" data-id="${esc(obj.id)}">Delete</button>
  </div>
  ${selected(type, obj.id) ? `<div>${fields}</div>` : ""}`;
}

function field(type, obj, prop, label, value, kind = "number", step = "0.5") {
  const id = `f-${type}-${obj.id}-${prop}`;
  const extra = kind === "number" ? `inputmode="decimal" step="${step}"` : "";
  return `<label class="field">${esc(label)}
    <input id="${id}" data-type="${type}" data-id="${esc(obj.id)}" data-prop="${prop}" type="${kind}" ${extra} value="${esc(value)}">
  </label>`;
}

function libraryOptions() {
  const lib = readLibrary();
  const ids = Object.keys(lib);
  if (!ids.length) return `<option value="">No saved jobs</option>`;
  return `<option value="">Choose…</option>` + ids.map((id) => {
    const name = lib[id]?.project?.name || "Untitled";
    return `<option value="${esc(id)}">${esc(name)}</option>`;
  }).join("");
}

function renderDesign() {
  const d = project.design;
  const systems = systemsForSlope(d.slope);
  const system = systems.find((s) => s.id === d.seriesId) || systems[0];
  const root = document.getElementById("design-root");
  const focusId = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : null;
  root.innerHTML = `
    <div class="row">
      <label class="field">Field slope
        <select id="slope">${FIELD_SLOPES.map((s) => `<option value="${s.value}" ${Math.abs(s.value - d.slope) < 1e-6 ? "selected" : ""}>${esc(s.label)} in/ft</option>`).join("")}</select>
      </label>
      <label class="field">Panel series
        <select id="series">${systems.map((s) => `<option value="${esc(s.id)}" ${s.id === d.seriesId ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>
      </label>
    </div>
    <p class="hint">${esc(system?.source || "")}${system?.note ? " " + esc(system.note) : ""}</p>
    <div class="row">
      <label class="field">Minimum at drain (in)
        <input id="min-t" type="number" inputmode="decimal" min="0" step="0.125" value="${esc(d.minThickness)}">
      </label>
      <label class="field">Waste %
        <input id="waste" type="number" inputmode="decimal" min="0" step="1" value="${esc(d.wastePct)}">
      </label>
    </div>
    <div class="row">
      <label class="field">R per inch
        <input id="r-inch" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(d.rPerInch)}">
      </label>
      <label class="field">Cricket factor
        <input id="cricket-factor" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(d.cricketFactor)}">
      </label>
    </div>
    <p class="hint">Cricket and saddle overlays use ${esc(slopeLabel(d.slope * d.cricketFactor))}. Twice the field is the usual rule. On a 1/2 in/ft roof, NRCA keeps the saddle at 1/2 in/ft — set the factor to 1. R per inch defaults to polyiso LTTR, 5.7.</p>
    <div class="checks">
      <label><input type="checkbox" id="build-saddles" ${d.buildSaddles ? "checked" : ""}> 2× saddles between drains</label>
      <label><input type="checkbox" id="build-crickets" ${d.buildCrickets ? "checked" : ""}> Crickets behind curbs</label>
    </div>
    <label class="field">Length-to-width (blank = NRCA)
      <input id="lw-ratio" type="number" inputmode="decimal" min="0.5" step="0.5" placeholder="Auto" value="${d.lwRatio ?? ""}">
    </label>
    <p class="hint">NRCA maximum is 3:1 for 1/8 and 1/4 in/ft, and 4:1 for 1/2 in/ft. Crickets are shortened so they stay on the roof.</p>
    <h3 style="font-size:0.95rem;margin:0.8rem 0 0.35rem">Flat base layers</h3>
    <div class="chips-edit" id="base-chips">
      ${d.baseLayers.map((t, i) => `<span class="pill">${esc(t)}" <button type="button" data-remove-base="${i}" aria-label="Remove ${t} inch layer">×</button></span>`).join("")}
      <select id="add-base" class="inline-select" style="max-width:11rem">
        <option value="">Add board…</option>
        ${[0.5, 1, 1.5, 2, 2.5, 3, 4].map((t) => `<option value="${t}">${t}"</option>`).join("")}
      </select>
    </div>
    <div class="row">
      <label class="field">Grid origin X
        <input id="origin-x" type="number" inputmode="decimal" step="0.5" value="${esc(d.gridOriginX)}">
      </label>
      <label class="field">Grid origin Y
        <input id="origin-y" type="number" inputmode="decimal" step="0.5" value="${esc(d.gridOriginY)}">
      </label>
    </div>
    <p class="hint">Shift the 4 ft module if the building doesn’t land on the grid. Partial edge modules are counted by the area that sits on the roof.</p>`;
  if (focusId) document.getElementById(focusId)?.focus();
}

function renderTakeoff() {
  const root = document.getElementById("takeoff-root");
  const p = result;
  const rows = [];
  for (const row of p.panels) {
    rows.push(`<tr><td>Panel ${esc(row.letter)}</td><td>${esc(row.min)}"–${esc(row.max)}"</td><td>${formatNumber(row.net, 1)}</td><td>${row.order}</td><td>${formatNumber(row.orderBoardFeet, 0)}</td></tr>`);
  }
  for (const row of p.fillBoards) {
    rows.push(`<tr><td>Fill ${esc(row.thickness)}"</td><td>Under the repeat</td><td>${formatNumber(row.netSheets, 1)}</td><td>${row.orderSheets}</td><td>${formatNumber(row.orderBoardFeet, 0)}</td></tr>`);
  }
  for (const row of p.baseBoards) {
    rows.push(`<tr><td>Base ${esc(row.thickness)}"</td><td>Whole roof</td><td>${formatNumber(row.netSheets, 1)}</td><td>${row.orderSheets}</td><td>${formatNumber(row.orderBoardFeet, 0)}</td></tr>`);
  }
  for (const item of p.cricket.items) {
    rows.push(`<tr><td>${esc(item.name)}</td><td>${formatFeet(item.length)} × ${formatFeet(item.width)} · peak ${formatInchesShort(item.peak)}</td><td>${formatNumber(item.area, 0)} ft²</td><td></td><td>${formatNumber(item.boardFeet, 0)}</td></tr>`);
  }
  for (const row of p.cricket.panels) {
    rows.push(`<tr><td>Cricket ${esc(row.letter)}</td><td>${esc(slopeLabel(p.cricketSlope))}</td><td>${formatNumber(row.net, 1)}</td><td>${row.order}</td><td>${formatNumber(row.orderBoardFeet, 0)}</td></tr>`);
  }
  root.innerHTML = `
    <div class="statgrid">
      <div class="stat"><span>Roof</span><strong>${formatNumber(p.squares, 2)} sq</strong><em>${formatNumber(p.area, 0)} ft²</em></div>
      <div class="stat"><span>Average thickness</span><strong>${formatInchesShort(p.avgThickness)}</strong><em>${formatNumber(p.avgThickness, 2)} in</em></div>
      <div class="stat"><span>Average R</span><strong>R-${formatNumber(p.avgR, 1)}</strong><em>${formatNumber(p.rPerInch ?? project.design.rPerInch, 1)} per inch</em></div>
      <div class="stat"><span>At the drain</span><strong>${formatInchesShort(p.minDesign)}</strong><em>R-${formatNumber(p.rAtDrain, 1)}</em></div>
      <div class="stat"><span>High point</span><strong>${formatInchesShort(p.maxThickness)}</strong><em>R-${formatNumber(p.rAtHigh, 1)}</em></div>
      <div class="stat"><span>Max edge</span><strong>${p.maxPerimeter ? formatInchesShort(p.maxPerimeter.t) : "—"}</strong><em>${p.maxCurbEdge ? "Curb " + formatInchesShort(p.maxCurbEdge.t) : "Check metal height"}</em></div>
      <div class="stat"><span>Design board feet</span><strong>${formatNumber(p.designBoardFeet, 0)}</strong><em>Actual volume</em></div>
      <div class="stat"><span>Catalog board feet</span><strong>${formatNumber(p.nominalOrderBoardFeet, 0)}</strong><em>Letter averages, with ${formatNumber(project.design.wastePct, 0)}% waste</em></div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th><th>Detail</th><th>Net</th><th>Order</th><th>Bd ft</th></tr></thead>
        <tbody>${rows.join("") || `<tr><td colspan="5">Add a roof and a drain to see quantities.</td></tr>`}</tbody>
      </table>
    </div>
    <p class="note">${p.modules ? `${p.cutModules} of ${p.modules} modules are cut by a valley, ridge, or sump. Raise the waste percent if that share is high.` : ""} Field letters follow the thin edge of each 4×4 module. Saddles and crickets are an extra overlay at ${esc(slopeLabel(p.cricketSlope))}, counted on top of the field panels. Catalog board feet use each letter’s average thickness. Design board feet are the real tapered volume.</p>`;
  const meta = [
    project.name,
    slopeLabel(project.design.slope),
    result.system ? result.system.name : "",
    `min ${formatInchesShort(result.minDesign)}`,
    `${formatNumber(project.design.wastePct, 0)}% waste`,
    new Date().toLocaleDateString(),
  ].filter(Boolean).join(" · ");
  document.getElementById("print-meta").textContent = meta;
}

function render(opts = {}) {
  document.getElementById("project-name").value = project.name;
  if (opts.forms !== false) {
    renderBuild();
    renderDesign();
  }
  renderWarnings();
  renderTakeoff();
  renderPlan();
}

function setTool(tool) {
  ui.tool = tool;
  ui.edgeAnchor = null;
  document.querySelectorAll(".tool").forEach((btn) => btn.classList.toggle("active", btn.dataset.tool === tool));
}

function setPage(page) {
  ui.page = page;
  document.body.dataset.page = page;
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.page === page));
  if (page === "plan") requestAnimationFrame(updateScale);
}

function hitTest(x, y) {
  const tol = Math.max(1.25, ui.view.w / 90);
  if (ui.selection && (ui.selection.type === "section" || ui.selection.type === "curb")) {
    const o = selectedObject();
    if (o) {
      const corners = [
        ["sw", o.x, o.y],
        ["se", o.x + o.w, o.y],
        ["nw", o.x, o.y + o.h],
        ["ne", o.x + o.w, o.y + o.h],
      ];
      for (const [corner, cx, cy] of corners) {
        if (Math.hypot(x - cx, y - cy) <= tol) return { kind: "handle", corner };
      }
    }
  }
  for (const d of project.drains) {
    if (Math.hypot(x - d.x, y - d.y) <= tol) return { kind: "drain", id: d.id };
  }
  for (const s of project.scuppers) {
    if (Math.hypot(x - s.x, y - s.y) <= tol) return { kind: "scupper", id: s.id };
  }
  for (const e of project.lowEdges) {
    if (distToSegment(x, y, e.x1, e.y1, e.x2, e.y2) <= tol * 0.8) return { kind: "edge", id: e.id };
  }
  for (const c of [...project.curbs].reverse()) {
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return { kind: "curb", id: c.id };
  }
  const sections = [...project.sections].sort((a, b) => a.w * a.h - b.w * b.h);
  for (const s of sections) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { kind: "section", id: s.id };
  }
  return null;
}

function nearestRoofEdge(x, y) {
  let best = null;
  for (const s of project.sections) {
    const edges = [
      [s.x, s.y, s.x + s.w, s.y],
      [s.x + s.w, s.y, s.x + s.w, s.y + s.h],
      [s.x, s.y + s.h, s.x + s.w, s.y + s.h],
      [s.x, s.y, s.x, s.y + s.h],
    ];
    for (const e of edges) {
      const d = distToSegment(x, y, e[0], e[1], e[2], e[3]);
      if (d <= 1.6 && (!best || d < best.d)) best = { d, x1: e[0], y1: e[1], x2: e[2], y2: e[3] };
    }
  }
  return best;
}

function draftRect(drag) {
  const x = Math.min(drag.x0, drag.x1);
  const y = Math.min(drag.y0, drag.y1);
  return { x, y, w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) };
}

function applyRect(obj, drag) {
  const r = draftRect(drag);
  obj.x = r.x;
  obj.y = r.y;
  obj.w = Math.max(2, r.w);
  obj.h = Math.max(2, r.h);
}

function onPointerDown(ev) {
  if (ev.button != null && ev.button !== 0) return;
  svg.setPointerCapture(ev.pointerId);
  ui.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (ui.pointers.size === 2) {
    ui.pinch = { dist: pinchDistance(), view: { ...ui.view } };
    ui.drag = null;
    return;
  }
  const roof = clientToRoof(ev);
  const x = snap(roof.x);
  const y = snap(roof.y);
  if (ui.tool === "pan" || ev.shiftKey) {
    ui.drag = { kind: "pan", cx: ev.clientX, cy: ev.clientY, view: { ...ui.view } };
    return;
  }
  if (ui.tool === "section" || ui.tool === "curb") {
    ui.drag = { kind: "new-rect", type: ui.tool, x0: x, y0: y, x1: x, y1: y };
    return;
  }
  if (ui.tool === "drain") {
    mutate(() => {
      const n = project.drains.length + 1;
      const drain = { id: uid("d"), name: `D${n}`, x, y, sumpSize: 4, sumpDepth: 0.5 };
      project.drains.push(drain);
      ui.selection = { type: "drain", id: drain.id };
    });
    return;
  }
  if (ui.tool === "scupper") {
    mutate(() => {
      const sc = { id: uid("s"), name: `S${project.scuppers.length + 1}`, x, y, sumpSize: 0, sumpDepth: 0 };
      project.scuppers.push(sc);
      ui.selection = { type: "scupper", id: sc.id };
    });
    return;
  }
  if (ui.tool === "edge") {
    const near = nearestRoofEdge(roof.x, roof.y);
    if (near && !ui.edgeAnchor) {
      mutate(() => {
        const edge = { id: uid("e"), name: `Edge ${project.lowEdges.length + 1}`, x1: near.x1, y1: near.y1, x2: near.x2, y2: near.y2 };
        project.lowEdges.push(edge);
        ui.selection = { type: "edge", id: edge.id };
      });
      return;
    }
    if (!ui.edgeAnchor) {
      ui.edgeAnchor = { x, y };
      renderPlan();
      return;
    }
    mutate(() => {
      const edge = {
        id: uid("e"),
        name: `Edge ${project.lowEdges.length + 1}`,
        x1: ui.edgeAnchor.x,
        y1: ui.edgeAnchor.y,
        x2: x,
        y2: y,
      };
      if (Math.hypot(edge.x2 - edge.x1, edge.y2 - edge.y1) >= 2) {
        project.lowEdges.push(edge);
        ui.selection = { type: "edge", id: edge.id };
      }
      ui.edgeAnchor = null;
    });
    return;
  }
  const hit = hitTest(roof.x, roof.y);
  if (hit?.kind === "handle") {
    const obj = selectedObject();
    ui.drag = {
      kind: "resize",
      corner: hit.corner,
      id: obj.id,
      type: ui.selection.type,
      before: JSON.stringify(project),
      x0: obj.x,
      y0: obj.y,
      x1: obj.x + obj.w,
      y1: obj.y + obj.h,
    };
    return;
  }
  if (hit && ui.tool === "select") {
    ui.selection = { type: hit.kind, id: hit.id };
    const obj = selectedObject();
    ui.drag = {
      kind: "move",
      type: hit.kind,
      id: hit.id,
      before: JSON.stringify(project),
      lx: roof.x,
      ly: roof.y,
      ox: obj.x ?? obj.x1,
      oy: obj.y ?? obj.y1,
    };
    render({ forms: true });
    return;
  }
  ui.selection = null;
  ui.drag = { kind: "pan", cx: ev.clientX, cy: ev.clientY, view: { ...ui.view } };
  renderBuild();
}

function onPointerMove(ev) {
  if (!ui.pointers.has(ev.pointerId)) return;
  ui.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (ui.pinch && ui.pointers.size >= 2) {
    const dist = pinchDistance();
    const factor = ui.pinch.dist / dist;
    const mid = pinchMid();
    zoomAt(mid.x, mid.y, factor, ui.pinch.view);
    return;
  }
  if (!ui.drag) return;
  if (ui.drag.kind === "pan") {
    const dx = (ev.clientX - ui.drag.cx) * (ui.view.w / svg.clientWidth);
    const dy = (ev.clientY - ui.drag.cy) * (ui.view.h / svg.clientHeight);
    ui.view = {
      x: ui.drag.view.x - dx,
      y: ui.drag.view.y + dy,
      w: ui.drag.view.w,
      h: ui.drag.view.h,
    };
    renderPlan();
    return;
  }
  const roof = clientToRoof(ev);
  const x = snap(roof.x);
  const y = snap(roof.y);
  if (ui.drag.kind === "new-rect") {
    ui.drag.x1 = x;
    ui.drag.y1 = y;
    renderPlan();
    return;
  }
  if (ui.drag.kind === "move") {
    const obj = findById(ui.drag.type, ui.drag.id);
    if (!obj) return;
    const dx = x - snap(ui.drag.lx);
    const dy = y - snap(ui.drag.ly);
    if (ui.drag.type === "edge") {
      const orig = JSON.parse(ui.drag.before);
      const src = listOf(orig, ui.drag.type).find((item) => item.id === ui.drag.id);
      obj.x1 = src.x1 + dx;
      obj.y1 = src.y1 + dy;
      obj.x2 = src.x2 + dx;
      obj.y2 = src.y2 + dy;
    } else {
      obj.x = snap(ui.drag.ox + (roof.x - ui.drag.lx));
      obj.y = snap(ui.drag.oy + (roof.y - ui.drag.ly));
    }
    scheduleRefresh();
    return;
  }
  if (ui.drag.kind === "resize") {
    const obj = findById(ui.drag.type, ui.drag.id);
    if (!obj) return;
    let x0 = ui.drag.x0;
    let y0 = ui.drag.y0;
    let x1 = ui.drag.x1;
    let y1 = ui.drag.y1;
    if (ui.drag.corner.includes("w")) x0 = x;
    if (ui.drag.corner.includes("e")) x1 = x;
    if (ui.drag.corner.includes("s")) y0 = y;
    if (ui.drag.corner.includes("n")) y1 = y;
    applyRect(obj, { x0, y0, x1, y1 });
    scheduleRefresh();
  }
}

function onPointerUp(ev) {
  ui.pointers.delete(ev.pointerId);
  if (ui.pointers.size < 2) ui.pinch = null;
  const drag = ui.drag;
  ui.drag = null;
  if (!drag) return;
  if (drag.kind === "new-rect") {
    const r = draftRect(drag);
    if (r.w >= 2 && r.h >= 2) {
      mutate(() => {
        if (drag.type === "section") {
          const section = { id: uid("sec"), name: `Section ${project.sections.length + 1}`, ...r };
          project.sections.push(section);
          ui.selection = { type: "section", id: section.id };
        } else {
          const curb = { id: uid("c"), name: `RTU-${project.curbs.length + 1}`, ...r };
          project.curbs.push(curb);
          ui.selection = { type: "curb", id: curb.id };
        }
      });
    } else renderPlan();
    return;
  }
  if (drag.kind === "move" || drag.kind === "resize") {
    const before = drag.before;
    if (before !== JSON.stringify(project)) {
      undoStack.push(before);
      futureStack = [];
      persist();
    }
    recompute();
    render();
  }
}

function listOf(obj, type) {
  return { section: obj.sections, drain: obj.drains, scupper: obj.scuppers, edge: obj.lowEdges, curb: obj.curbs }[type] || [];
}
function findById(type, id) {
  return listOf(project, type).find((item) => item.id === id);
}

let refreshTimer = 0;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    persist();
    recompute();
    render({ forms: false });
    syncSelectionInputs();
  }, 60);
}

function syncSelectionInputs() {
  const obj = selectedObject();
  if (!obj || !ui.selection) return;
  for (const prop of Object.keys(obj)) {
    const input = document.getElementById(`f-${ui.selection.type}-${obj.id}-${prop}`);
    if (input && document.activeElement !== input) input.value = obj[prop];
  }
}

function pinchDistance() {
  const pts = [...ui.pointers.values()];
  if (pts.length < 2) return 1;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
}
function pinchMid() {
  const pts = [...ui.pointers.values()];
  return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
}

function zoomAt(clientX, clientY, factor, baseView = ui.view) {
  const rect = svg.getBoundingClientRect();
  const px = (clientX - rect.left) / rect.width;
  const py = (clientY - rect.top) / rect.height;
  const w = clamp(baseView.w * factor, 12, 4000);
  const h = clamp(baseView.h * factor, 12, 4000);
  const roofX = baseView.x + px * baseView.w;
  const roofY = baseView.y + (1 - py) * baseView.h;
  ui.view = { x: roofX - px * w, y: roofY - (1 - py) * h, w, h };
  renderPlan();
}
function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function download(filename, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function bind() {
  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerUp);
  svg.addEventListener("pointercancel", onPointerUp);
  svg.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    zoomAt(ev.clientX, ev.clientY, ev.deltaY > 0 ? 1.08 : 0.92);
  }, { passive: false });

  document.querySelectorAll(".tool").forEach((btn) => btn.addEventListener("click", () => setTool(btn.dataset.tool)));
  document.getElementById("mode-letters").addEventListener("click", () => {
    ui.mode = "letters";
    document.getElementById("mode-letters").classList.add("active");
    document.getElementById("mode-thick").classList.remove("active");
    renderPlan();
  });
  document.getElementById("mode-thick").addEventListener("click", () => {
    ui.mode = "thickness";
    document.getElementById("mode-thick").classList.add("active");
    document.getElementById("mode-letters").classList.remove("active");
    renderPlan();
  });
  document.getElementById("zoom-in").addEventListener("click", () => zoomAt(svg.clientWidth / 2 + svg.getBoundingClientRect().left, svg.clientHeight / 2 + svg.getBoundingClientRect().top, 0.8));
  document.getElementById("zoom-out").addEventListener("click", () => zoomAt(svg.clientWidth / 2 + svg.getBoundingClientRect().left, svg.clientHeight / 2 + svg.getBoundingClientRect().top, 1.25));
  document.getElementById("zoom-fit").addEventListener("click", () => { fitView(); renderPlan(); });
  document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => setPage(tab.dataset.page)));

  document.getElementById("project-name").addEventListener("input", (ev) => {
    project.name = ev.target.value;
    persist();
  });
  document.getElementById("btn-sample").addEventListener("click", () => {
    undoStack.push(JSON.stringify(project));
    project = normalizeProject(sampleProject());
    ui.selection = null;
    fitView();
    futureStack = [];
    persist();
    recompute();
    render();
    setPage("plan");
  });
  document.getElementById("btn-save").addEventListener("click", () => {
    const lib = readLibrary();
    if (!project.id) project.id = uid("job");
    lib[project.id] = { savedAt: Date.now(), project };
    localStorage.setItem(STORE, JSON.stringify(lib));
    persist();
    renderBuild();
  });
  document.getElementById("btn-print").addEventListener("click", () => window.print());
  document.getElementById("btn-csv").addEventListener("click", () => {
    const safe = (project.name || "taper-plan").replace(/[^\w.-]+/g, "-").slice(0, 40);
    download(`${safe}-takeoff.csv`, takeoffCsv(result), "text/csv");
  });

  document.getElementById("side").addEventListener("input", onSideInput);
  document.getElementById("side").addEventListener("change", onSideChange);
  document.getElementById("side").addEventListener("click", onSideClick);
  document.getElementById("side").addEventListener("focusin", (ev) => {
    if (ev.target.matches("input")) ui.editSnapshot = JSON.stringify(project);
  });
  document.getElementById("side").addEventListener("focusout", () => {
    if (ui.editSnapshot && ui.editSnapshot !== JSON.stringify(project)) {
      undoStack.push(ui.editSnapshot);
      if (undoStack.length > 40) undoStack.shift();
      futureStack = [];
    }
    ui.editSnapshot = null;
    persist();
  });

  window.addEventListener("keydown", (ev) => {
    const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(ev.target.tagName);
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      if (ev.shiftKey) redo();
      else undo();
      return;
    }
    if (typing) return;
    const map = { v: "select", h: "pan", r: "section", d: "drain", s: "scupper", e: "edge", c: "curb" };
    if (map[ev.key.toLowerCase()]) setTool(map[ev.key.toLowerCase()]);
    if (ev.key === "Escape") {
      ui.edgeAnchor = null;
      ui.selection = null;
      setTool("select");
      render();
    }
    if (ev.key === "Delete" || ev.key === "Backspace") {
      if (ui.selection) deleteSelection(ui.selection.type, ui.selection.id);
    }
    if (ev.key === "0") { fitView(); renderPlan(); }
  });
  window.addEventListener("beforeprint", () => { fitView(); renderPlan(); });
  window.addEventListener("resize", () => updateScale());
}

function onSideInput(ev) {
  const t = ev.target;
  if (t.dataset.prop) {
    const obj = findById(t.dataset.type, t.dataset.id);
    if (!obj) return;
    obj[t.dataset.prop] = t.type === "number" ? num(t.value) : t.value;
    if ((t.dataset.prop === "w" || t.dataset.prop === "h") && obj[t.dataset.prop] < 0) obj[t.dataset.prop] = 0;
    scheduleRefresh();
    return;
  }
  if (t.id === "min-t") project.design.minThickness = Math.max(0, num(t.value));
  if (t.id === "waste") project.design.wastePct = Math.max(0, num(t.value));
  if (t.id === "r-inch") project.design.rPerInch = Math.max(0, num(t.value));
  if (t.id === "cricket-factor") project.design.cricketFactor = Math.max(0, num(t.value));
  if (t.id === "lw-ratio") project.design.lwRatio = t.value === "" ? null : Math.max(0.5, num(t.value));
  if (t.id === "origin-x") project.design.gridOriginX = num(t.value);
  if (t.id === "origin-y") project.design.gridOriginY = num(t.value);
  if (["min-t", "waste", "r-inch", "cricket-factor", "lw-ratio", "origin-x", "origin-y"].includes(t.id)) {
    scheduleRefresh();
  }
}

function onSideChange(ev) {
  const t = ev.target;
  if (t.id === "slope") {
    mutate(() => {
      project.design.slope = num(t.value);
      const systems = systemsForSlope(project.design.slope);
      if (!systems.some((s) => s.id === project.design.seriesId)) project.design.seriesId = systems[0]?.id;
    });
    return;
  }
  if (t.id === "series") {
    mutate(() => { project.design.seriesId = t.value; });
    return;
  }
  if (t.id === "snap") {
    project.design.snap = num(t.value);
    persist();
    return;
  }
  if (t.id === "build-saddles" || t.id === "build-crickets") {
    mutate(() => {
      project.design.buildSaddles = document.getElementById("build-saddles").checked;
      project.design.buildCrickets = document.getElementById("build-crickets").checked;
    });
    return;
  }
  if (t.id === "add-base" && t.value) {
    const thickness = num(t.value);
    mutate(() => project.design.baseLayers.push(thickness));
    return;
  }
  if (t.id === "upload-json" && t.files?.[0]) {
    const file = t.files[0];
    file.text().then((text) => {
      const data = JSON.parse(text);
      undoStack.push(JSON.stringify(project));
      project = normalizeProject(data.project || data);
      ui.selection = null;
      fitView();
      persist();
      recompute();
      render();
    }).catch(() => {
      alert("That file is not a Taper Plan project.");
    });
  }
}

function onSideClick(ev) {
  const delBase = ev.target.closest("[data-remove-base]");
  if (delBase) {
    const index = Number(delBase.dataset.removeBase);
    mutate(() => project.design.baseLayers.splice(index, 1));
    return;
  }
  const del = ev.target.closest("[data-delete]");
  if (del) {
    ev.stopPropagation();
    deleteSelection(del.dataset.delete, del.dataset.id);
    return;
  }
  const card = ev.target.closest("[data-select]");
  if (card && ev.target.tagName !== "INPUT") {
    ui.selection = { type: card.dataset.select, id: card.dataset.id };
    renderBuild();
    renderPlan();
  }
  if (ev.target.id === "lib-load") {
    const id = document.getElementById("library").value;
    const lib = readLibrary();
    if (!id || !lib[id]) return;
    undoStack.push(JSON.stringify(project));
    project = normalizeProject(lib[id].project);
    ui.selection = null;
    fitView();
    persist();
    recompute();
    render();
  }
  if (ev.target.id === "lib-delete") {
    const id = document.getElementById("library").value;
    if (!id) return;
    const lib = readLibrary();
    delete lib[id];
    localStorage.setItem(STORE, JSON.stringify(lib));
    renderBuild();
  }
  if (ev.target.id === "btn-json") {
    const safe = (project.name || "taper-plan").replace(/[^\w.-]+/g, "-").slice(0, 40);
    download(`${safe}.json`, JSON.stringify(project, null, 2), "application/json");
  }
}

function deleteSelection(type, id) {
  mutate(() => {
    const key = { section: "sections", drain: "drains", scupper: "scuppers", edge: "lowEdges", curb: "curbs" }[type];
    project[key] = project[key].filter((item) => item.id !== id);
    if (ui.selection?.id === id) ui.selection = null;
  });
}

fitView();
bind();
render();
