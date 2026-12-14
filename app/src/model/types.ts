import type { FlatInput } from '../calculators/flat';
import type { PricingBook } from '../calculators/pricing';
import type { ResidentialInput } from '../calculators/residential';
import type { Vec } from '../calculators/pitch';

export type PhotoTag = 'overview' | 'drain' | 'curb' | 'damage' | 'other';
export type LowSide = 'bottom' | 'top' | 'left' | 'right' | null;

export interface Photo {
  id: string;
  dataUrl: string;
  caption: string;
  tag: PhotoTag;
  createdAt: string;
}

export interface RoofSection {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Drain {
  id: string;
  name: string;
  x: number;
  y: number;
  sumpSize: number;
  sumpDepth: number;
}

export interface Scupper {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface Curb {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Design {
  slope: number;
  seriesId: string;
  minThickness: number;
  baseLayers: number[];
  wastePct: number;
  rPerInch: number;
  cricketFactor: number;
  buildSaddles: boolean;
  buildCrickets: boolean;
  lwRatio: number | null;
  panelSize: number;
  gridOriginX: number;
  gridOriginY: number;
  snap: number;
}

export interface Job {
  id: string;
  name: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  photos: Photo[];
  sections: RoofSection[];
  drains: Drain[];
  scuppers: Scupper[];
  curbs: Curb[];
  lowSide: LowSide;
  design: Design;
  flat: FlatInput;
  residential: ResidentialInput;
}

export interface Calibration {
  /** Platform-corrected gravity sample while the phone lay face up on a level surface. */
  up: Vec | null;
  savedAt: string | null;
}

export interface Database {
  version: 1;
  seeded: boolean;
  jobs: Job[];
  pricing: PricingBook;
  calibration: Calibration;
}

export const PHOTO_TAGS: { id: PhotoTag; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'drain', label: 'Drain' },
  { id: 'curb', label: 'Curb' },
  { id: 'damage', label: 'Damage' },
  { id: 'other', label: 'Other' },
];
