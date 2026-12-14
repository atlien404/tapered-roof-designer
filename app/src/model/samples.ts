import { defaultFlatInput, type FlatInput } from '../calculators/flat';
import { defaultResidentialInput, type ResidentialInput } from '../calculators/residential';
import { defaultDesign } from './defaults';
import type { Job } from './types';

const STAMP = '2026-01-01T00:00:00.000Z';

export function sampleWarehouse(): Job {
  const flat: FlatInput = {
    ...defaultFlatInput('tpo'),
    areaSqFt: 5952,
    perimeterLf: 320,
    flashingLf: 28,
    walkpadCount: 6,
    insulationLayers: [],
  };
  return {
    id: 'sample-warehouse',
    name: 'Sample warehouse',
    address: '100 Example Industrial Blvd',
    notes: 'Sample only. 100 ft by 60 ft, two drains, one curb. Replace the address.',
    createdAt: STAMP,
    updatedAt: STAMP,
    photos: [],
    sections: [{ id: 'sec-main', name: 'Main roof', x: 0, y: 0, w: 100, h: 60 }],
    drains: [
      { id: 'd1', name: 'D1', x: 25, y: 30, sumpSize: 4, sumpDepth: 0.5 },
      { id: 'd2', name: 'D2', x: 75, y: 30, sumpSize: 4, sumpDepth: 0.5 },
    ],
    scuppers: [],
    curbs: [{ id: 'rtu-1', name: 'RTU-1', x: 21, y: 34, w: 8, h: 6 }],
    lowSide: null,
    design: {
      ...defaultDesign(),
      slope: 0.25,
      seriesId: 'quarter-xyzz',
      minThickness: 0.5,
      wastePct: 10,
      rPerInch: 5.7,
      cricketFactor: 2,
      buildSaddles: true,
      buildCrickets: true,
    },
    flat,
    residential: defaultResidentialInput(),
  };
}

export function sampleHouse(): Job {
  const residential: ResidentialInput = {
    ...defaultResidentialInput(),
    planes: [
      {
        id: 'plane-main',
        name: 'Main roof',
        pitchRise: 6,
        areaMode: 'footprint',
        footprintLengthFt: 40,
        footprintWidthFt: 28,
        measuredSqFt: 0,
      },
    ],
    complexity: 'simple',
    wastePct: 10,
    eaveLf: 80,
    rakeLf: 62.6,
    hipRidgeLf: 40,
    valleyLf: 0,
    pipeBoots: 2,
    ridgeVentLf: 36,
  };
  return {
    id: 'sample-house',
    name: 'Sample house',
    address: '12 Example Lane',
    notes: 'Sample gable, 6/12. Replace the measurements.',
    createdAt: STAMP,
    updatedAt: STAMP,
    photos: [],
    sections: [],
    drains: [],
    scuppers: [],
    curbs: [],
    lowSide: null,
    design: defaultDesign(),
    flat: defaultFlatInput('tpo'),
    residential,
  };
}
