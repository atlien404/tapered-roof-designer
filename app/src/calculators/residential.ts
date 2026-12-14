import { orderUp, positive } from './order';

/**
 * Steep-slope shingle estimate.
 *
 * Squares come from footprint × the pitch factor, or from an area you measured.
 * Pitch factor is sqrt(1 + (rise/12)^2). Waste follows the complexity you pick
 * and is applied to field shingles and to starter, hip and ridge, drip edge,
 * valley metal, and nails. Underlayment has its own waste because the roll
 * overlap is not the same as the shingle waste.
 *
 * Defaults are planning numbers, not a bundle label:
 * - 3 bundles per square
 * - starter strip 120 ft per bundle
 * - hip and ridge cap 25 ft per bundle
 * - synthetic underlayment 1,000 sq ft per roll
 * - ice and water 200 sq ft per roll, 3 ft wide
 * - drip edge and valley metal in 10 ft pieces
 * - 2 lb of shingle nails per square
 * - 250 cap nails per square
 *
 * Ice-and-water eave courses default to 0. Valleys are included when you enter
 * valley length. Much of Georgia is outside the IRC ice-barrier zone; turn on
 * eave courses when the spec calls for them.
 */

export type AreaMode = 'footprint' | 'measured';
export type Complexity = 'simple' | 'typical' | 'complex';

export interface RoofPlane {
  id: string;
  name: string;
  pitchRise: number;
  areaMode: AreaMode;
  footprintLengthFt: number;
  footprintWidthFt: number;
  measuredSqFt: number;
}

export interface ResidentialInput {
  planes: RoofPlane[];
  complexity: Complexity;
  wastePct: number;
  eaveLf: number;
  rakeLf: number;
  hipRidgeLf: number;
  valleyLf: number;
  bundlesPerSquare: number;
  starterLfPerBundle: number;
  ridgeLfPerBundle: number;
  underlaymentSqFtPerRoll: number;
  underlaymentWastePct: number;
  includeIceAndWater: boolean;
  iceAndWaterEaveCourses: number;
  iceAndWaterRollSqFt: number;
  iceAndWaterWidthFt: number;
  dripPieceFt: number;
  includeValleyMetal: boolean;
  valleyPieceFt: number;
  pipeBoots: number;
  boxVents: number;
  ridgeVentLf: number;
  ridgeVentPieceFt: number;
  nailsLbPerSquare: number;
  capNailsPerSquare: number;
}

export const COMPLEXITY_WASTE: Record<Complexity, number> = {
  simple: 10,
  typical: 15,
  complex: 20,
};

export function defaultPlane(name = 'Main roof'): RoofPlane {
  return {
    id: 'plane-main',
    name,
    pitchRise: 6,
    areaMode: 'footprint',
    footprintLengthFt: 0,
    footprintWidthFt: 0,
    measuredSqFt: 0,
  };
}

export function defaultResidentialInput(): ResidentialInput {
  return {
    planes: [defaultPlane()],
    complexity: 'simple',
    wastePct: COMPLEXITY_WASTE.simple,
    eaveLf: 0,
    rakeLf: 0,
    hipRidgeLf: 0,
    valleyLf: 0,
    bundlesPerSquare: 3,
    starterLfPerBundle: 120,
    ridgeLfPerBundle: 25,
    underlaymentSqFtPerRoll: 1000,
    underlaymentWastePct: 10,
    includeIceAndWater: true,
    iceAndWaterEaveCourses: 0,
    iceAndWaterRollSqFt: 200,
    iceAndWaterWidthFt: 3,
    dripPieceFt: 10,
    includeValleyMetal: true,
    valleyPieceFt: 10,
    pipeBoots: 0,
    boxVents: 0,
    ridgeVentLf: 0,
    ridgeVentPieceFt: 4,
    nailsLbPerSquare: 2,
    capNailsPerSquare: 250,
  };
}

export function pitchFactor(risePer12: number): number {
  const rise = Number.isFinite(risePer12) ? risePer12 : 0;
  return Math.sqrt(1 + (rise / 12) * (rise / 12));
}

export function planeArea(plane: RoofPlane): number {
  if (plane.areaMode === 'measured') return positive(plane.measuredSqFt);
  return positive(plane.footprintLengthFt) * positive(plane.footprintWidthFt) * pitchFactor(plane.pitchRise);
}

export function residentialArea(input: ResidentialInput): number {
  return (input.planes || []).reduce((sum, plane) => sum + planeArea(plane), 0);
}

export interface ResidentialResult {
  areaSqFt: number;
  squares: number;
  lines: import('./flat').QtyLine[];
}

export function residentialQuantities(input: ResidentialInput): ResidentialResult {
  const area = residentialArea(input);
  const squares = area / 100;
  const waste = input.wastePct;
  const lines: import('./flat').QtyLine[] = [];
  const bundlesPer = positive(input.bundlesPerSquare) || 3;

  push(lines, {
    id: 'steep.bundle',
    priceId: 'steep.bundle',
    label: 'Shingle bundles',
    qty: orderUp(squares * bundlesPer, waste, 1),
    unit: 'bundles',
    note: `${bundlesPer} bundles per square, with ${waste}% waste.`,
  });

  const starterCoverage = positive(input.starterLfPerBundle) || 120;
  const starterLf = positive(input.eaveLf) + positive(input.rakeLf);
  push(lines, {
    id: 'steep.starter',
    priceId: 'steep.starter',
    label: 'Starter bundles',
    qty: starterCoverage > 0 ? orderUp(starterLf / starterCoverage, waste, 1) : 0,
    unit: 'bundles',
    note: `Eaves plus rakes. ${starterCoverage} ft per bundle.`,
  });

  const ridgeCoverage = positive(input.ridgeLfPerBundle) || 25;
  push(lines, {
    id: 'steep.ridge',
    priceId: 'steep.ridge',
    label: 'Hip and ridge bundles',
    qty: ridgeCoverage > 0 ? orderUp(positive(input.hipRidgeLf) / ridgeCoverage, waste, 1) : 0,
    unit: 'bundles',
    note: `${ridgeCoverage} ft per bundle.`,
  });

  const underCoverage = positive(input.underlaymentSqFtPerRoll) || 1000;
  push(lines, {
    id: 'steep.underlayment',
    priceId: 'steep.underlayment',
    label: 'Underlayment rolls',
    qty: orderUp(area / underCoverage, input.underlaymentWastePct, 1),
    unit: 'rolls',
    note: `${underCoverage} sq ft per roll, ${input.underlaymentWastePct}% waste for overlap and cuts.`,
  });

  if (input.includeIceAndWater) {
    const width = positive(input.iceAndWaterWidthFt) || 3;
    const courses = Math.max(0, input.iceAndWaterEaveCourses || 0);
    const iceSf = positive(input.valleyLf) * width + positive(input.eaveLf) * width * courses;
    const rollSf = positive(input.iceAndWaterRollSqFt) || 200;
    push(lines, {
      id: 'steep.iceWater',
      priceId: 'steep.iceWater',
      label: 'Ice and water rolls',
      qty: rollSf > 0 ? orderUp(iceSf / rollSf, waste, 1) : 0,
      unit: 'rolls',
      note:
        courses > 0
          ? `Valleys plus ${courses} eave course${courses === 1 ? '' : 's'} at ${width} ft wide.`
          : `Valleys only, ${width} ft wide. Eave courses are off.`,
    });
  }

  const dripPiece = positive(input.dripPieceFt) || 10;
  push(lines, {
    id: 'steep.drip',
    priceId: 'steep.drip',
    label: 'Drip edge',
    qty: orderUp((positive(input.eaveLf) + positive(input.rakeLf)) / dripPiece, waste, 1),
    unit: 'pieces',
    note: `${dripPiece} ft pieces on eaves and rakes.`,
  });

  if (input.includeValleyMetal && positive(input.valleyLf) > 0) {
    const piece = positive(input.valleyPieceFt) || 10;
    push(lines, {
      id: 'steep.valley',
      priceId: 'steep.valley',
      label: 'Valley metal',
      qty: orderUp(input.valleyLf / piece, waste, 1),
      unit: 'pieces',
      note: `${piece} ft pieces.`,
    });
  }

  push(lines, {
    id: 'steep.pipeBoot',
    priceId: 'steep.pipeBoot',
    label: 'Pipe boots',
    qty: Math.ceil(positive(input.pipeBoots) - 1e-9),
    unit: 'each',
    note: 'Count you enter.',
  });
  push(lines, {
    id: 'steep.boxVent',
    priceId: 'steep.boxVent',
    label: 'Box vents',
    qty: Math.ceil(positive(input.boxVents) - 1e-9),
    unit: 'each',
    note: 'Count you enter.',
  });
  const ventPiece = positive(input.ridgeVentPieceFt) || 4;
  push(lines, {
    id: 'steep.ridgeVent',
    priceId: 'steep.ridgeVent',
    label: 'Ridge vent',
    qty: orderUp(positive(input.ridgeVentLf) / ventPiece, 0, 1),
    unit: 'pieces',
    note: `${ventPiece} ft pieces. Waste is not added; lengthen the run if you want extra.`,
  });

  push(lines, {
    id: 'steep.nails',
    priceId: 'steep.nails',
    label: 'Shingle nails',
    qty: orderUp(squares * positive(input.nailsLbPerSquare), waste, 1),
    unit: 'lb',
    note: `${input.nailsLbPerSquare} lb per square, including waste. A high-wind nailing pattern uses more.`,
  });
  push(lines, {
    id: 'steep.capNails',
    priceId: 'steep.capNails',
    label: 'Cap nails',
    qty: orderUp(squares * positive(input.capNailsPerSquare), input.underlaymentWastePct, 1),
    unit: 'each',
    note: `${input.capNailsPerSquare} per square of underlayment.`,
  });

  return {
    areaSqFt: area,
    squares,
    lines: lines.filter((line) => line.qty > 0),
  };
}

function push(lines: import('./flat').QtyLine[], line: import('./flat').QtyLine) {
  lines.push(line);
}
