import { defaultFlatInput } from '../calculators/flat';
import { defaultPricing } from '../calculators/pricing';
import { defaultResidentialInput } from '../calculators/residential';
import type { Calibration, Database, Design, Job } from './types';

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function defaultDesign(): Design {
  return {
    slope: 0.25,
    seriesId: 'quarter-xyzz',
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
  };
}

export function blankJob(name = 'New job'): Job {
  const stamp = nowIso();
  return {
    id: uid('job'),
    name,
    address: '',
    notes: '',
    createdAt: stamp,
    updatedAt: stamp,
    photos: [],
    sections: [{ id: uid('sec'), name: 'Section 1', x: 0, y: 0, w: 40, h: 30 }],
    drains: [],
    scuppers: [],
    curbs: [],
    lowSide: null,
    design: defaultDesign(),
    flat: defaultFlatInput('tpo'),
    residential: defaultResidentialInput(),
  };
}

export function emptyCalibration(): Calibration {
  return { up: null, savedAt: null };
}

export function emptyDatabase(): Database {
  return {
    version: 1,
    seeded: false,
    jobs: [],
    pricing: defaultPricing(),
    calibration: emptyCalibration(),
  };
}
