/** One-click example: 100 ft × 60 ft roof, two interior drains, one RTU curb. */

export function sampleProject() {
  return {
    version: 1,
    name: "Sample — 100 × 60, two drains",
    sections: [{ id: "sec-main", name: "Main roof", x: 0, y: 0, w: 100, h: 60 }],
    drains: [
      { id: "d1", name: "D1", x: 25, y: 30, sumpSize: 4, sumpDepth: 0.5 },
      { id: "d2", name: "D2", x: 75, y: 30, sumpSize: 4, sumpDepth: 0.5 },
    ],
    scuppers: [],
    lowEdges: [],
    curbs: [{ id: "rtu-1", name: "RTU-1", x: 21, y: 34, w: 8, h: 6 }],
    design: {
      slope: 0.25,
      seriesId: "quarter-xyzz",
      minThickness: 0.5,
      baseLayers: [],
      wastePct: 10,
      rPerInch: 5.7,
      cricketFactor: 2,
      buildSaddles: true,
      buildCrickets: true,
      lwRatio: null,
      panelSize: 4,
      gridOriginX: 0,
      gridOriginY: 0,
      snap: 1,
    },
  };
}
