import assert from "node:assert/strict";
import { test } from "node:test";
import { allSystems, defaultSeriesId, getSystem, systemsForSlope } from "../js/panel-series.js";
import { formatFeet, formatInchesShort, slopeLabel } from "../js/format.js";
import {
  analyze,
  breakFill,
  fieldThicknessAt,
  mapTaperToPanel,
  orderQty,
  pointInSaddle,
  saddleInset,
  takeoffCsv,
  totalThicknessAt,
  unionArea,
} from "../js/engine.js";
import { sampleProject } from "../js/sample.js";

test("panel series cover the factory slopes and shop letter names", () => {
  for (const slope of [0.125, 0.1875, 0.25, 0.5]) {
    const systems = systemsForSlope(slope);
    assert.ok(systems.length >= 1, `missing series for ${slope}`);
    assert.equal(getSystem(defaultSeriesId(slope)).slope, slope);
  }
  const letters = new Map();
  for (const system of allSystems()) {
    for (const panel of system.panels) {
      const key = `${system.slope}:${panel.letter}`;
      letters.set(key, panel);
      assert.ok(panel.max > panel.min);
      const rise = panel.max - panel.min;
      assert.ok(Math.abs(rise - system.slope * 4) < 1e-6, `${system.id} ${panel.letter} rise`);
    }
    for (let i = 1; i < system.panels.length; i++) {
      assert.ok(Math.abs(system.panels[i].min - system.panels[i - 1].max) < 1e-6);
    }
  }
  assert.ok(allSystems().some((s) => s.id === "eighth-xyz"));
  assert.deepEqual(
    getSystem("eighth-xyz").panels.map((p) => p.letter),
    ["X", "Y", "Z"],
  );
  assert.deepEqual(
    getSystem("quarter-abcd").panels.map((p) => p.letter),
    ["A", "B", "C", "D"],
  );
  assert.ok(getSystem("half-q").panels.some((p) => p.letter === "Q"));
  assert.ok(getSystem("half-q").panels.some((p) => p.letter === "QQ"));
  assert.ok(getSystem("quarter-xyzz").panels.some((p) => p.letter === "X"));
});

test("rectangle union area handles L shapes and overlaps", () => {
  assert.equal(unionArea([{ x: 0, y: 0, w: 40, h: 20 }, { x: 40, y: 0, w: 20, h: 10 }]), 1000);
  const overlap = unionArea([
    { x: 0, y: 0, w: 30, h: 30 },
    { x: 20, y: 0, w: 30, h: 30 },
  ]);
  assert.equal(overlap, 1500);
  const l = unionArea([
    { x: 0, y: 0, w: 40, h: 20 },
    { x: 0, y: 20, w: 20, h: 20 },
  ]);
  assert.equal(l, 1200);
});

test("flat fill breaks into stock board thicknesses", () => {
  assert.deepEqual(breakFill(0), []);
  assert.deepEqual(breakFill(4), [4]);
  assert.deepEqual(breakFill(6), [4, 2]);
  assert.deepEqual(breakFill(5.5), [4, 1.5]);
  assert.deepEqual(breakFill(2.5), [2.5]);
});

test("panel letters follow the thin edge and repeat with flat fill", () => {
  const xyzz = getSystem("quarter-xyzz");
  const letter = (t) => {
    const m = mapTaperToPanel(xyzz, t);
    return { letter: m.letter, fill: m.fill };
  };
  assert.deepEqual(letter(0.5), { letter: "X", fill: 0 });
  assert.deepEqual(letter(1.49), { letter: "X", fill: 0 });
  assert.deepEqual(letter(1.5), { letter: "Y", fill: 0 });
  assert.deepEqual(letter(2.5), { letter: "Z", fill: 0 });
  assert.deepEqual(letter(3.5), { letter: "ZZ", fill: 0 });
  assert.deepEqual(letter(4.49), { letter: "ZZ", fill: 0 });
  assert.deepEqual(letter(4.5), { letter: "X", fill: 4 });
  assert.deepEqual(letter(5.5), { letter: "Y", fill: 4 });
  assert.deepEqual(letter(8), { letter: "ZZ", fill: 4 });
  assert.equal(mapTaperToPanel(xyzz, 0.25).belowMin, true);

  const ghi = getSystem("quarter-ghi");
  assert.equal(mapTaperToPanel(ghi, 1).letter, "G");
  assert.equal(mapTaperToPanel(ghi, 2).letter, "H");
  assert.deepEqual(
    { letter: mapTaperToPanel(ghi, 4).letter, fill: mapTaperToPanel(ghi, 4).fill },
    { letter: "G", fill: 3 },
  );

  const aa = getSystem("eighth-standard");
  assert.equal(mapTaperToPanel(aa, 0.5).letter, "AA");
  assert.equal(mapTaperToPanel(aa, 2.5).letter, "AA");
  assert.equal(mapTaperToPanel(aa, 2.5).fill, 2);
});

test("order quantity applies waste and rounds up once", () => {
  assert.equal(orderQty(0, 10), 0);
  assert.equal(orderQty(10, 10), 11);
  assert.equal(orderQty(10, 0), 10);
  assert.equal(orderQty(0.2, 5), 1);
});

test("four-way thickness uses max-norm distance, not the diagonal", () => {
  const project = {
    sections: [{ id: "s", x: 0, y: 0, w: 40, h: 40 }],
    drains: [{ id: "d", x: 0, y: 0, sumpSize: 0, sumpDepth: 0 }],
    design: { slope: 0.25, minThickness: 0.5, seriesId: "quarter-xyzz" },
  };
  const a = fieldThicknessAt(project, 10, 0);
  const b = fieldThicknessAt(project, 10, 10);
  const c = fieldThicknessAt(project, 6, 10);
  assert.equal(a, 0.5 + 2.5);
  assert.equal(b, a);
  assert.equal(c, a);
  assert.ok(fieldThicknessAt(project, 12, 4) > a);
});

test("sump is a smooth bowl down to the minimum at the drain", () => {
  const project = {
    sections: [{ id: "s", x: 0, y: 0, w: 30, h: 30 }],
    drains: [{ id: "d", x: 10, y: 10, sumpSize: 4, sumpDepth: 0.5 }],
    design: { slope: 0.25, minThickness: 0.5 },
  };
  assert.equal(fieldThicknessAt(project, 10, 10), 0.5);
  assert.equal(fieldThicknessAt(project, 10, 11), 0.75);
  assert.equal(fieldThicknessAt(project, 10, 12), 1);
  assert.equal(fieldThicknessAt(project, 10, 16), 1 + 0.25 * 4);
});

test("one-way slope to a low edge averages half the rise", () => {
  const project = {
    name: "Edge",
    sections: [{ id: "s", x: 0, y: 0, w: 20, h: 10 }],
    lowEdges: [{ id: "e", x1: 0, y1: 0, x2: 20, y2: 0 }],
    design: { slope: 0.25, minThickness: 0.5, wastePct: 0, rPerInch: 5.7, seriesId: "quarter-xyzz" },
  };
  assert.equal(fieldThicknessAt(project, 4, 0), 0.5);
  assert.equal(fieldThicknessAt(project, 4, 10), 3);
  const result = analyze(project);
  assert.equal(result.area, 200);
  assert.ok(Math.abs(result.avgThickness - 1.75) < 0.02);
  assert.ok(Math.abs(result.maxPerimeter.t - 3) < 0.02);
  assert.ok(Math.abs(result.avgR - 1.75 * 5.7) < 0.05);
  assert.equal(result.squares, 2);
});

test("two drains share a ridge and a diamond saddle", () => {
  const project = {
    sections: [{ id: "s", x: 0, y: 0, w: 100, h: 60 }],
    drains: [
      { id: "d1", name: "D1", x: 25, y: 30, sumpSize: 0, sumpDepth: 0 },
      { id: "d2", name: "D2", x: 75, y: 30, sumpSize: 0, sumpDepth: 0 },
    ],
    design: {
      slope: 0.25,
      minThickness: 0.5,
      buildSaddles: true,
      buildCrickets: true,
      cricketFactor: 2,
      wastePct: 0,
      seriesId: "quarter-xyzz",
    },
  };
  assert.equal(fieldThicknessAt(project, 50, 30), 0.5 + 25 * 0.25);
  assert.equal(fieldThicknessAt(project, 0, 0), 0.5 + 30 * 0.25);
  const result = analyze(project);
  assert.equal(result.layout.saddles.length, 1);
  const saddle = result.layout.saddles[0];
  assert.ok(Math.abs(saddle.L - 50) < 1e-6);
  assert.ok(Math.abs(saddle.W - 50 / 3) < 1e-6);
  assert.equal(pointInSaddle(saddle, 50, 30), true);
  assert.equal(pointInSaddle(saddle, 0, 0), false);
  assert.ok(Math.abs(saddleInset(saddle, 25, 30)) < 0.05);
  assert.ok(Math.abs(saddleInset(saddle, 50, 30) - saddle.inradius) < 0.05);
  const center = totalThicknessAt(project, result.layout, 50, 30);
  const field = 0.5 + 25 * 0.25;
  assert.ok(Math.abs(center - (field + 0.5 * saddle.inradius)) < 0.05);
  assert.ok(result.layout.ridges.length >= 1);
  assert.ok(result.layout.valleys.length >= 4);
  assert.ok(result.layout.hips.length >= 4);
});

test("curb cricket sits on the upslope face at twice the field slope", () => {
  const project = {
    sections: [{ id: "s", x: 0, y: 0, w: 100, h: 60 }],
    drains: [{ id: "d1", name: "D1", x: 25, y: 30, sumpSize: 0, sumpDepth: 0 }],
    curbs: [{ id: "rtu", name: "RTU-1", x: 21, y: 34, w: 8, h: 6 }],
    design: {
      slope: 0.25,
      minThickness: 0.5,
      cricketFactor: 2,
      buildSaddles: false,
      buildCrickets: true,
      seriesId: "quarter-xyzz",
      wastePct: 0,
    },
  };
  const result = analyze(project);
  assert.equal(result.layout.crickets.length, 1);
  const cricket = result.layout.crickets[0];
  assert.equal(cricket.face, "north");
  assert.ok(cricket.apex.y > cricket.m.y);
  assert.ok(Math.abs(cricket.H - 0.5 * 4) < 1e-6);
  const peak = totalThicknessAt(project, result.layout, cricket.m.x, cricket.m.y);
  const field = fieldThicknessAt(project, cricket.m.x, cricket.m.y);
  assert.ok(Math.abs(peak - (field + cricket.H)) < 0.05);
  assert.ok(result.cricket.netBoardFeet > 0);
  assert.ok(result.cricket.system);
  assert.equal(result.cricket.system.id, "half-q");
  assert.equal(result.area, 100 * 60 - 8 * 6);
});

test("base layers add everywhere and R follows the editable per-inch value", () => {
  const project = {
    sections: [{ id: "s", x: 0, y: 0, w: 16, h: 16 }],
    drains: [{ id: "d", x: 8, y: 8, sumpSize: 0, sumpDepth: 0 }],
    design: {
      slope: 0.25,
      minThickness: 0.5,
      baseLayers: [1.5, 1.5],
      rPerInch: 5.6,
      buildSaddles: false,
      wastePct: 10,
      seriesId: "quarter-xyzz",
    },
  };
  const result = analyze(project);
  assert.equal(result.base, 3);
  assert.equal(totalThicknessAt(project, result.layout, 8, 8), 3.5);
  assert.ok(Math.abs(result.avgR - result.avgThickness * 5.6) < 1e-6);
  assert.equal(result.baseBoards.length, 1);
  assert.equal(result.baseBoards[0].thickness, 1.5);
  assert.ok(result.baseBoards[0].orderSheets >= result.baseBoards[0].netSheets);
});

test("sample roof is 100 by 60 with two drains, a saddle, and a sensible takeoff", () => {
  const result = analyze(sampleProject());
  assert.equal(result.area, 6000 - 48);
  assert.equal(result.squares, 59.52);
  assert.equal(totalThicknessAt(result.project, result.layout, 25, 30), 0.5);
  assert.ok(Math.abs(fieldThicknessAt(result.project, 0, 0) - 8) < 1e-6);
  const saddleT = totalThicknessAt(result.project, result.layout, 50, 30);
  assert.ok(saddleT > 10 && saddleT < 11.2, `saddle thickness ${saddleT}`);
  assert.ok(result.maxThickness + 1e-6 >= saddleT);
  assert.ok(result.maxPerimeter.t > 7.5 && result.maxPerimeter.t < 8.3);
  assert.ok(result.avgThickness > result.minDesign);
  assert.ok(result.avgThickness < result.maxThickness);
  assert.ok(Math.abs(result.avgR - result.avgThickness * 5.7) < 1e-6);
  const netPanels = result.panels.reduce((s, p) => s + p.net, 0);
  assert.ok(Math.abs(netPanels * 16 - result.area) < 1);
  assert.ok(result.panels.some((p) => p.letter === "X"));
  assert.ok(result.panels.some((p) => p.letter === "ZZ"));
  assert.ok(result.fillBoards.some((b) => b.thickness === 4));
  assert.ok(result.panels.reduce((s, p) => s + p.order, 0) > netPanels);
  assert.equal(result.layout.saddles.length, 1);
  assert.equal(result.layout.crickets.length, 1);
  assert.equal(result.layout.crickets[0].face, "north");
  assert.ok(result.designBoardFeet > 0);
  assert.ok(result.cricket.netBoardFeet > 0);
  const csv = takeoffCsv(result);
  assert.match(csv, /Taper panel/);
  assert.match(csv, /Saddle/);
  assert.match(csv, /manufacturer tapered layout/);
  assert.ok(result.highPoints.length >= 1);
});

test("turning saddles off leaves the field ridge at the field slope", () => {
  const project = sampleProject();
  project.design.buildSaddles = false;
  project.curbs = [];
  const result = analyze(project);
  assert.equal(result.layout.saddles.length, 0);
  const mid = totalThicknessAt(result.project, result.layout, 50, 30);
  assert.ok(Math.abs(mid - 6.75) < 0.02, `mid ${mid}`);
});

test("formatters speak in feet-inches and slope fractions", () => {
  assert.equal(formatFeet(100), `100'-0"`);
  assert.equal(formatFeet(50 / 3), `16'-8"`);
  assert.equal(formatInchesShort(6.75), `6 3/4"`);
  assert.equal(formatInchesShort(0.5), `1/2"`);
  assert.equal(slopeLabel(0.25), `1/4" / ft`);
});
