import { orderUp, positive } from './order';

/**
 * Flat-roof material estimate. Every rate below is a planning default, not a
 * manufacturer's coverage. The screen keeps each one editable.
 *
 * - Membrane waste stands in for side laps, end laps, and cuts.
 * - Seam length is area ÷ (roll width − lap). That is a stand-in when the
 *   roof outline is only area and perimeter.
 * - Mechanically attached fasteners are spaced along that seam length.
 * - Insulation fasteners are a flat count per board, not a wind-uplift pattern.
 * - Mod-bit rolls use a published net coverage (default 1 square) plus waste
 *   for cuts. Base and cap are both counted.
 * - Ballast is pounds per square foot converted to tons.
 * - Ice, adhesives, primer, and tape use the coverage rates on the input.
 */

export type Membrane = 'tpo' | 'pvc' | 'epdm' | 'modbit';
export type Attachment = 'mechanically-attached' | 'fully-adhered' | 'ballasted' | 'torch';
export type InsulationAttach = 'fasteners' | 'adhesive';

export interface InsulationLayer {
  id: string;
  thicknessIn: number;
}

export interface FlatInput {
  membrane: Membrane;
  attachment: Attachment;
  areaSqFt: number;
  perimeterLf: number;
  rollWidthFt: number;
  rollCoverageSqFt: number;
  membraneWastePct: number;
  lapFt: number;
  seamFastenerSpacingFt: number;
  fastenerWastePct: number;
  insulationLayers: InsulationLayer[];
  boardSqFt: number;
  insulationWastePct: number;
  fastenersPerBoard: number;
  insulationAttach: InsulationAttach;
  coverBoard: boolean;
  coverBoardSqFt: number;
  coverWastePct: number;
  edgeMetal: boolean;
  edgeWastePct: number;
  edgePieceFt: number;
  flashingLf: number;
  flashingWastePct: number;
  bondingCoverageSqFtPerGal: number;
  insulationAdhesiveCoverageSqFtPerGal: number;
  seamTapeRollLf: number;
  primerLfPerGal: number;
  walkpadCount: number;
  ballastPsf: number;
}

export interface QtyLine {
  id: string;
  priceId: string;
  label: string;
  qty: number;
  unit: string;
  note: string;
}

export function defaultFlatInput(membrane: Membrane = 'tpo'): FlatInput {
  const modbit = membrane === 'modbit';
  const epdm = membrane === 'epdm';
  return {
    membrane,
    attachment: modbit ? 'torch' : 'mechanically-attached',
    areaSqFt: 0,
    perimeterLf: 0,
    rollWidthFt: modbit ? 3.25 : 10,
    rollCoverageSqFt: modbit ? 100 : 1000,
    membraneWastePct: modbit ? 10 : 15,
    lapFt: modbit ? 0.33 : 0.5,
    seamFastenerSpacingFt: 1,
    fastenerWastePct: 10,
    insulationLayers: [{ id: 'layer-1', thicknessIn: 2 }],
    boardSqFt: 32,
    insulationWastePct: 10,
    fastenersPerBoard: 8,
    insulationAttach: 'fasteners',
    coverBoard: false,
    coverBoardSqFt: 32,
    coverWastePct: 10,
    edgeMetal: true,
    edgeWastePct: 10,
    edgePieceFt: 10,
    flashingLf: 0,
    flashingWastePct: 10,
    bondingCoverageSqFtPerGal: 50,
    insulationAdhesiveCoverageSqFtPerGal: 100,
    seamTapeRollLf: 100,
    primerLfPerGal: 300,
    walkpadCount: 0,
    ballastPsf: epdm ? 10 : 10,
  };
}

export function flatQuantities(input: FlatInput): QtyLine[] {
  const area = positive(input.areaSqFt);
  const lines: QtyLine[] = [];
  const waste = input.membraneWastePct;
  const coverage = positive(input.rollCoverageSqFt);
  const rolls = coverage > 0 ? orderUp(area / coverage, waste, 1) : 0;
  const note = 'Estimate. Confirm coverage and lap with the product data sheet.';

  if (input.membrane === 'modbit') {
    push(lines, {
      id: 'flat.modbitBase',
      priceId: 'flat.modbitBase',
      label: 'Mod-bit base sheet',
      qty: rolls,
      unit: 'rolls',
      note,
    });
    push(lines, {
      id: 'flat.modbitCap',
      priceId: 'flat.modbitCap',
      label: 'Mod-bit cap sheet',
      qty: rolls,
      unit: 'rolls',
      note,
    });
  } else if (rolls > 0) {
    const name = input.membrane === 'tpo' ? 'TPO' : input.membrane === 'pvc' ? 'PVC' : 'EPDM';
    push(lines, {
      id: 'flat.membraneRoll',
      priceId: 'flat.membraneRoll',
      label: `${name} membrane`,
      qty: rolls,
      unit: 'rolls',
      note: `${input.rollWidthFt} ft roll, ${input.rollCoverageSqFt} sq ft before waste. ${note}`,
    });
  }

  const effectiveWidth = Math.max(0.5, positive(input.rollWidthFt) - Math.max(0, input.lapFt));
  const seamLf = effectiveWidth > 0 ? area / effectiveWidth : 0;

  if (input.attachment === 'mechanically-attached' && input.membrane !== 'modbit' && seamLf > 0) {
    const spacing = positive(input.seamFastenerSpacingFt) || 1;
    const fasteners = orderUp(seamLf / spacing, input.fastenerWastePct, 1);
    push(lines, {
      id: 'flat.fastener',
      priceId: 'flat.fastener',
      label: 'Membrane fasteners',
      qty: fasteners,
      unit: 'each',
      note: `Estimate along seams at ${spacing} ft spacing. Not a wind-uplift pattern.`,
    });
    push(lines, {
      id: 'flat.plate',
      priceId: 'flat.plate',
      label: 'Seam plates',
      qty: fasteners,
      unit: 'each',
      note: 'One plate per membrane fastener.',
    });
  }

  if (input.attachment === 'fully-adhered') {
    const galCoverage = positive(input.bondingCoverageSqFtPerGal);
    if (galCoverage > 0 && area > 0) {
      push(lines, {
        id: 'flat.membraneAdhesive',
        priceId: 'flat.membraneAdhesive',
        label: 'Bonding adhesive',
        qty: orderUp(area / galCoverage, 0, 1),
        unit: 'gal',
        note: `Estimate at ${galCoverage} sq ft per gallon, both surfaces included in that rate.`,
      });
    }
  }

  if (input.attachment === 'ballasted' && area > 0) {
    const tons = (area * positive(input.ballastPsf)) / 2000;
    push(lines, {
      id: 'flat.ballast',
      priceId: 'flat.ballast',
      label: 'Stone ballast',
      qty: orderUp(tons, 0, 0.1),
      unit: 'tons',
      note: `Estimate at ${input.ballastPsf} psf. Rounded up to the nearest 0.1 ton.`,
    });
  }

  if (input.membrane === 'epdm' && seamLf > 0 && input.attachment !== 'fully-adhered') {
    const tapeLf = positive(input.seamTapeRollLf) || 100;
    push(lines, {
      id: 'flat.seamTape',
      priceId: 'flat.seamTape',
      label: 'EPDM seam tape',
      qty: orderUp(seamLf / tapeLf, waste, 1),
      unit: 'rolls',
      note: `Seam length estimated from roll width. ${tapeLf} ft per roll.`,
    });
    const primerRate = positive(input.primerLfPerGal) || 300;
    push(lines, {
      id: 'flat.primer',
      priceId: 'flat.primer',
      label: 'Seam primer',
      qty: orderUp(seamLf / primerRate, waste, 1),
      unit: 'gal',
      note: `Estimate at ${primerRate} linear feet of seam per gallon.`,
    });
  }

  const boardSqFt = positive(input.boardSqFt) || 32;
  let insulationBoards = 0;
  const byThickness = new Map<number, number>();
  for (const layer of input.insulationLayers || []) {
    const thickness = positive(layer.thicknessIn);
    if (!thickness || area <= 0) continue;
    const boards = orderUp(area / boardSqFt, input.insulationWastePct, 1);
    insulationBoards += boards;
    byThickness.set(thickness, (byThickness.get(thickness) || 0) + boards);
  }
  for (const [thickness, boards] of [...byThickness.entries()].sort((a, b) => b[0] - a[0])) {
    push(lines, {
      id: `flat.insulBoard.${thickness}`,
      priceId: 'flat.insulBoard',
      label: `${trimNum(thickness)}" polyiso boards`,
      qty: boards,
      unit: 'boards',
      note: `${boardSqFt} sq ft per board. One price is used for every thickness.`,
    });
  }

  if (input.insulationAttach === 'fasteners' && insulationBoards > 0) {
    const each = orderUp(insulationBoards * positive(input.fastenersPerBoard), input.fastenerWastePct, 1);
    push(lines, {
      id: 'flat.insulFastener',
      priceId: 'flat.insulFastener',
      label: 'Insulation fasteners',
      qty: each,
      unit: 'each',
      note: `${input.fastenersPerBoard} per board, plus waste. Confirm the uplift pattern.`,
    });
    push(lines, {
      id: 'flat.insulPlate',
      priceId: 'flat.insulPlate',
      label: 'Insulation plates',
      qty: each,
      unit: 'each',
      note: 'One plate per insulation fastener.',
    });
  }

  if (input.insulationAttach === 'adhesive' && area > 0 && (input.insulationLayers || []).length > 0) {
    const rate = positive(input.insulationAdhesiveCoverageSqFtPerGal) || 100;
    const layers = input.insulationLayers.filter((layer) => positive(layer.thicknessIn) > 0).length;
    push(lines, {
      id: 'flat.insulAdhesive',
      priceId: 'flat.insulAdhesive',
      label: 'Insulation adhesive',
      qty: orderUp((area * layers) / rate, 0, 1),
      unit: 'gal',
      note: `Estimate at ${rate} sq ft per gallon per layer.`,
    });
  }

  if (input.coverBoard && area > 0) {
    const coverSq = positive(input.coverBoardSqFt) || 32;
    push(lines, {
      id: 'flat.coverBoard',
      priceId: 'flat.coverBoard',
      label: 'Cover board',
      qty: orderUp(area / coverSq, input.coverWastePct, 1),
      unit: 'boards',
      note: `${coverSq} sq ft per board.`,
    });
  }

  if (input.edgeMetal && positive(input.perimeterLf) > 0) {
    const piece = positive(input.edgePieceFt) || 10;
    push(lines, {
      id: 'flat.edgeMetal',
      priceId: 'flat.edgeMetal',
      label: 'Edge metal',
      qty: orderUp(input.perimeterLf / piece, input.edgeWastePct, 1),
      unit: 'pieces',
      note: `${piece} ft sticks along the perimeter.`,
    });
  }

  if (positive(input.flashingLf) > 0) {
    push(lines, {
      id: 'flat.flashing',
      priceId: 'flat.flashing',
      label: 'Flashing',
      qty: orderUp(input.flashingLf, input.flashingWastePct, 1),
      unit: 'ft',
      note: 'Wall and curb flashing length you enter. Waste is applied.',
    });
  }

  if (positive(input.walkpadCount) > 0) {
    push(lines, {
      id: 'flat.walkpad',
      priceId: 'flat.walkpad',
      label: 'Walkway pads',
      qty: Math.ceil(input.walkpadCount - 1e-9),
      unit: 'each',
      note: 'Count of pads, typically 30 in × 30 in. No waste added.',
    });
  }

  return lines;
}

function push(lines: QtyLine[], line: QtyLine) {
  if (line.qty > 0) lines.push(line);
}

function trimNum(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}
