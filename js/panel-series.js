/**
 * Tapered polyiso panel series.
 *
 * Edit this file to match the letters your supplier actually ships.
 * Thicknesses are inches across a 4 ft × 4 ft panel. Slope is inches per foot.
 * The rise across one panel is slope × 4 ft, which must equal max − min.
 *
 * Letters follow the profiles published by Hunter Panels, Johns Manville,
 * Carlisle, and GAF. Two alternate shop namings are included because crews
 * sometimes say "1/8 X/Y/Z" or "1/4 A/B/C/D" for the same thicknesses.
 * They are not a second product — pick the naming your yard uses.
 *
 * Flat fill under a repeat of the series is (last.max − first.min) inches,
 * broken into the board thicknesses in FLAT_BOARD_THICKNESSES.
 */

export const FLAT_BOARD_THICKNESSES = [4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];

export const PANEL_SIZE_FT = 4;

/** Slopes offered in the design form, in inches per foot. */
export const FIELD_SLOPES = [
  { value: 0.125, label: "1/8" },
  { value: 0.1875, label: "3/16" },
  { value: 0.25, label: "1/4" },
  { value: 0.5, label: "1/2" },
];

/**
 * @type {Record<string, { slope: number, label: string, systems: PanelSystem[] }>}
 */
export const SERIES = {
  "1/8": {
    slope: 0.125,
    label: '1/8" per ft',
    systems: [
      {
        id: "eighth-extended",
        name: "Extended AA–FF",
        source: "Hunter, Johns Manville, Carlisle",
        panels: [
          { letter: "AA", min: 0.5, max: 1.0, perBundle: 64 },
          { letter: "A", min: 1.0, max: 1.5, perBundle: 38 },
          { letter: "B", min: 1.5, max: 2.0, perBundle: 26 },
          { letter: "C", min: 2.0, max: 2.5, perBundle: 20 },
          { letter: "D", min: 2.5, max: 3.0, perBundle: 16 },
          { letter: "E", min: 3.0, max: 3.5, perBundle: 14 },
          { letter: "F", min: 3.5, max: 4.0, perBundle: 12 },
          { letter: "FF", min: 4.0, max: 4.5, perBundle: 10 },
        ],
      },
      {
        id: "eighth-standard",
        name: "Standard AA–C + 2\" fill",
        source: "Hunter, Carlisle",
        panels: [
          { letter: "AA", min: 0.5, max: 1.0, perBundle: 64 },
          { letter: "A", min: 1.0, max: 1.5, perBundle: 38 },
          { letter: "B", min: 1.5, max: 2.0, perBundle: 26 },
          { letter: "C", min: 2.0, max: 2.5, perBundle: 20 },
        ],
      },
      {
        id: "eighth-xyz",
        name: "X–Z shop letters (alternate 1/8\" naming)",
        source: "Shop slang — same thicknesses as AA, A, B",
        note: "Some crews call 1/8 in/ft panels X, Y, and Z. These are not the 1/4 in/ft X and Y panels.",
        panels: [
          { letter: "X", min: 0.5, max: 1.0 },
          { letter: "Y", min: 1.0, max: 1.5 },
          { letter: "Z", min: 1.5, max: 2.0 },
        ],
      },
    ],
  },
  "3/16": {
    slope: 0.1875,
    label: '3/16" per ft',
    systems: [
      {
        id: "three-sixteenth-extended",
        name: "Extended JJ–MM",
        source: "Hunter, Carlisle",
        panels: [
          { letter: "JJ", min: 0.5, max: 1.25, perBundle: 54 },
          { letter: "KK", min: 1.25, max: 2.0, perBundle: 28 },
          { letter: "LL", min: 2.0, max: 2.75, perBundle: 20 },
          { letter: "MM", min: 2.75, max: 3.5, perBundle: 14 },
        ],
      },
      {
        id: "three-sixteenth-jkm",
        name: "J–M starting at 1\"",
        source: "Hunter, Carlisle",
        panels: [
          { letter: "J", min: 1.0, max: 1.75, perBundle: 34 },
          { letter: "K", min: 1.75, max: 2.5, perBundle: 22 },
          { letter: "L", min: 2.5, max: 3.25, perBundle: 16 },
          { letter: "M", min: 3.25, max: 4.0, perBundle: 12 },
        ],
      },
    ],
  },
  "1/4": {
    slope: 0.25,
    label: '1/4" per ft',
    systems: [
      {
        id: "quarter-xyzz",
        name: "Extended X–ZZ",
        source: "GAF, Johns Manville, Carlisle, Hunter",
        panels: [
          { letter: "X", min: 0.5, max: 1.5, perBundle: 48 },
          { letter: "Y", min: 1.5, max: 2.5, perBundle: 24 },
          { letter: "Z", min: 2.5, max: 3.5, perBundle: 16 },
          { letter: "ZZ", min: 3.5, max: 4.5, perBundle: 12 },
        ],
      },
      {
        id: "quarter-xy",
        name: "Standard X–Y + 2\" fill",
        source: "Hunter, Carlisle, GAF",
        panels: [
          { letter: "X", min: 0.5, max: 1.5, perBundle: 48 },
          { letter: "Y", min: 1.5, max: 2.5, perBundle: 24 },
        ],
      },
      {
        id: "quarter-ghi",
        name: "G–I starting at 1\"",
        source: "Johns Manville, Carlisle",
        panels: [
          { letter: "G", min: 1.0, max: 2.0, perBundle: 32 },
          { letter: "H", min: 2.0, max: 3.0, perBundle: 18 },
          { letter: "I", min: 3.0, max: 4.0, perBundle: 12 },
        ],
      },
      {
        id: "quarter-abcd",
        name: "A–D shop letters (alternate 1/4\" naming)",
        source: "Shop slang — same thicknesses as extended X–ZZ",
        note: "Some yards letter 1/4 in/ft panels A through D instead of X, Y, Z, ZZ.",
        panels: [
          { letter: "A", min: 0.5, max: 1.5 },
          { letter: "B", min: 1.5, max: 2.5 },
          { letter: "C", min: 2.5, max: 3.5 },
          { letter: "D", min: 3.5, max: 4.5 },
        ],
      },
    ],
  },
  "3/8": {
    slope: 0.375,
    label: '3/8" per ft',
    systems: [
      {
        id: "three-eighth-ss",
        name: "SS–TT",
        source: "Hunter, Carlisle",
        note: "Used mainly for crickets when the field is 3/16 in/ft (twice the field slope).",
        panels: [
          { letter: "SS", min: 0.5, max: 2.0, perBundle: 38 },
          { letter: "TT", min: 2.0, max: 3.5, perBundle: 16 },
        ],
      },
      {
        id: "three-eighth-s",
        name: "S starting at 1\"",
        source: "Hunter",
        panels: [{ letter: "S", min: 1.0, max: 2.5, perBundle: 26 }],
      },
    ],
  },
  "1/2": {
    slope: 0.5,
    label: '1/2" per ft',
    systems: [
      {
        id: "half-q",
        name: "Q–QQ",
        source: "Hunter, Johns Manville, Carlisle, GAF",
        panels: [
          { letter: "Q", min: 0.5, max: 2.5, perBundle: 32 },
          { letter: "QQ", min: 2.5, max: 4.5, perBundle: 12 },
        ],
      },
      {
        id: "half-xx",
        name: "XX starting at 1\"",
        source: "Hunter, Carlisle",
        panels: [{ letter: "XX", min: 1.0, max: 3.0, perBundle: 24 }],
      },
    ],
  },
};

export function allSystems() {
  const list = [];
  for (const group of Object.values(SERIES)) {
    for (const system of group.systems) {
      list.push({ ...system, slope: group.slope, slopeLabel: group.label });
    }
  }
  return list;
}

export function getSystem(id) {
  if (!id) return null;
  return allSystems().find((s) => s.id === id) || null;
}

export function systemsForSlope(slope) {
  const group = Object.values(SERIES).find((g) => Math.abs(g.slope - slope) < 1e-6);
  if (!group) return [];
  return group.systems.map((s) => ({ ...s, slope: group.slope, slopeLabel: group.label }));
}

export function defaultSeriesId(slope) {
  const systems = systemsForSlope(slope);
  return systems[0]?.id || null;
}

/** Nearest factory series for a cricket/saddle slope. Null if none is close. */
export function closestSystem(slope) {
  let best = null;
  let bestD = Infinity;
  for (const group of Object.values(SERIES)) {
    const d = Math.abs(group.slope - slope);
    if (d < bestD) {
      bestD = d;
      best = group;
    }
  }
  if (!best || bestD > 0.02) return null;
  return { ...best.systems[0], slope: best.slope, slopeLabel: best.label };
}

export function systemSpan(system) {
  const panels = system.panels;
  return panels[panels.length - 1].max - panels[0].min;
}
