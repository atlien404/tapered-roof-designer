import type { QtyLine } from './flat';

/** The slice of the shared taper engine this screen prices. */
export interface TaperTakeoff {
  squares: number;
  panels: { letter?: string; order: number }[];
  fillBoards: { orderSheets: number }[];
  baseBoards: { orderSheets: number }[];
  cricket: {
    panels: { order: number }[];
    orderBoardFeet: number;
  };
}

/**
 * Price the order quantities from js/engine.js. Waste is already inside those
 * order counts. Labor and disposal use net roof squares, not the wasted order.
 */
export function taperQuantityLines(result: TaperTakeoff): QtyLine[] {
  const lines: QtyLine[] = [];
  const panels = result.panels.reduce((sum, row) => sum + positive(row.order), 0);
  if (panels > 0) {
    lines.push({
      id: 'taper.panel',
      priceId: 'taper.panel',
      label: 'Taper panels',
      qty: panels,
      unit: 'panels',
      note: '4×4 order quantity, waste included. One price for every letter.',
    });
  }
  const fill = result.fillBoards.reduce((sum, row) => sum + positive(row.orderSheets), 0);
  if (fill > 0) {
    lines.push({
      id: 'taper.fill',
      priceId: 'taper.fill',
      label: 'Flat fill boards',
      qty: fill,
      unit: 'boards',
      note: 'Fill under repeats of the taper series.',
    });
  }
  const base = result.baseBoards.reduce((sum, row) => sum + positive(row.orderSheets), 0);
  if (base > 0) {
    lines.push({
      id: 'taper.base',
      priceId: 'taper.base',
      label: 'Base-layer boards',
      qty: base,
      unit: 'boards',
      note: 'Constant boards under the whole roof.',
    });
  }
  const cricketPanels = (result.cricket?.panels || []).reduce((sum, row) => sum + positive(row.order), 0);
  if (cricketPanels > 0) {
    lines.push({
      id: 'taper.cricketPanel',
      priceId: 'taper.cricketPanel',
      label: 'Cricket and saddle panels',
      qty: cricketPanels,
      unit: 'panels',
      note: 'Factory letters for the cricket slope, when a series exists.',
    });
  } else if (positive(result.cricket?.orderBoardFeet) > 0) {
    lines.push({
      id: 'taper.cricketBoardFoot',
      priceId: 'taper.cricketBoardFoot',
      label: 'Cricket and saddle',
      qty: Math.round(result.cricket.orderBoardFeet * 10) / 10,
      unit: 'board ft',
      note: 'Board feet when no factory cricket letter matches the slope.',
    });
  }
  return lines;
}

function positive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}
