import type { QtyLine } from './flat';

export type MarkupMode = 'markup' | 'margin';
export type TaxOn = 'total' | 'materials';

export interface PricingBook {
  updatedAt: string;
  markupMode: MarkupMode;
  /** Percent. Markup adds this fraction of cost. Margin is this fraction of the selling price. */
  markupPct: number;
  taxPct: number;
  taxOn: TaxOn;
  disposalPerSquare: number;
  laborTaperPerSquare: number;
  laborFlatPerSquare: number;
  laborSteepPerSquare: number;
  unitCosts: Record<string, number>;
}

export interface PricedLine extends QtyLine {
  unitCost: number;
  extended: number;
}

export interface PriceResult {
  materials: PricedLine[];
  materialsTotal: number;
  labor: number;
  laborSquares: number;
  disposal: number;
  disposalSquares: number;
  cost: number;
  markupAmount: number;
  tax: number;
  total: number;
}

export function defaultPricing(now = ''): PricingBook {
  return {
    updatedAt: now,
    markupMode: 'markup',
    markupPct: 0,
    taxPct: 0,
    taxOn: 'total',
    disposalPerSquare: 0,
    laborTaperPerSquare: 0,
    laborFlatPerSquare: 0,
    laborSteepPerSquare: 0,
    unitCosts: {},
  };
}

/** Round example costs for trying the screen. They are not a supplier price. */
export function examplePricing(now = ''): PricingBook {
  return {
    updatedAt: now,
    markupMode: 'markup',
    markupPct: 20,
    taxPct: 0,
    taxOn: 'total',
    disposalPerSquare: 8,
    laborTaperPerSquare: 85,
    laborFlatPerSquare: 75,
    laborSteepPerSquare: 90,
    unitCosts: {
      'taper.panel': 18,
      'taper.fill': 14,
      'taper.base': 14,
      'taper.cricketPanel': 18,
      'taper.cricketBoardFoot': 0.4,
      'flat.membraneRoll': 450,
      'flat.modbitBase': 120,
      'flat.modbitCap': 140,
      'flat.fastener': 0.35,
      'flat.plate': 0.25,
      'flat.insulBoard': 22,
      'flat.insulFastener': 0.3,
      'flat.insulPlate': 0.2,
      'flat.insulAdhesive': 28,
      'flat.membraneAdhesive': 40,
      'flat.coverBoard': 24,
      'flat.edgeMetal': 18,
      'flat.flashing': 4,
      'flat.seamTape': 55,
      'flat.primer': 45,
      'flat.walkpad': 28,
      'flat.ballast': 40,
      'steep.bundle': 35,
      'steep.starter': 40,
      'steep.ridge': 55,
      'steep.underlayment': 90,
      'steep.iceWater': 85,
      'steep.drip': 8,
      'steep.valley': 12,
      'steep.pipeBoot': 18,
      'steep.boxVent': 25,
      'steep.ridgeVent': 14,
      'steep.nails': 4,
      'steep.capNails': 0.05,
    },
  };
}

export function priceLines(args: {
  materials: QtyLine[];
  pricing: PricingBook;
  laborSquares: number;
  laborRate: number;
  disposalSquares?: number;
}): PriceResult {
  const materials = args.materials.map((line) => {
    const unitCost = numberOrZero(args.pricing.unitCosts[line.priceId]);
    return { ...line, unitCost, extended: line.qty * unitCost };
  });
  const materialsTotal = sum(materials.map((line) => line.extended));
  const laborSquares = Math.max(0, numberOrZero(args.laborSquares));
  const disposalSquares = Math.max(0, numberOrZero(args.disposalSquares ?? args.laborSquares));
  const labor = laborSquares * numberOrZero(args.laborRate);
  const disposal = disposalSquares * numberOrZero(args.pricing.disposalPerSquare);
  const cost = materialsTotal + labor + disposal;
  const { amount: markupAmount, priced } = applyMarkup(cost, args.pricing);
  const materialsPriced = applyMarkup(materialsTotal, args.pricing).priced;
  const taxBase = args.pricing.taxOn === 'materials' ? materialsPriced : priced;
  const tax = taxBase * (numberOrZero(args.pricing.taxPct) / 100);
  return {
    materials,
    materialsTotal,
    labor,
    laborSquares,
    disposal,
    disposalSquares,
    cost,
    markupAmount,
    tax,
    total: priced + tax,
  };
}

export function applyMarkup(cost: number, pricing: PricingBook): { amount: number; priced: number } {
  const pct = numberOrZero(pricing.markupPct);
  if (pricing.markupMode === 'margin') {
    const margin = Math.min(pct, 99.9) / 100;
    if (margin <= 0) return { amount: 0, priced: cost };
    const priced = cost / (1 - margin);
    return { amount: priced - cost, priced };
  }
  const amount = cost * (pct / 100);
  return { amount, priced: cost + amount };
}

export function money(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function numberOrZero(value: number | undefined): number {
  return Number.isFinite(value) ? (value as number) : 0;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
