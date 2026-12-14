import type { Takeoff } from './types';

import { analyze as analyzeRaw, roofArea as roofAreaRaw } from '../../../js/engine.js';
import {
  FIELD_SLOPES as fieldSlopesRaw,
  defaultSeriesId as defaultSeriesIdRaw,
  systemsForSlope as systemsForSlopeRaw,
} from '../../../js/panel-series.js';
import {
  formatFeet as formatFeetRaw,
  formatInchesShort as formatInchesShortRaw,
  formatNumber as formatNumberRaw,
  slopeLabel as slopeLabelRaw,
} from '../../../js/format.js';

export interface SlopeChoice {
  value: number;
  label: string;
}

export interface PanelSystem {
  id: string;
  name: string;
  slope: number;
}

export function analyze(input: unknown): Takeoff {
  return analyzeRaw(input) as Takeoff;
}

export function roofArea(input: unknown): number {
  return roofAreaRaw(input) as number;
}

export function fieldSlopes(): SlopeChoice[] {
  return fieldSlopesRaw as SlopeChoice[];
}

export function systemsForSlope(slope: number): PanelSystem[] {
  return systemsForSlopeRaw(slope) as PanelSystem[];
}

export function defaultSeriesId(slope: number): string | null {
  return (defaultSeriesIdRaw(slope) as string | null) ?? null;
}

export function formatInchesShort(value: number): string {
  return String(formatInchesShortRaw(value));
}

export function formatFeet(value: number): string {
  return String(formatFeetRaw(value));
}

export function formatNumber(value: number, digits = 1): string {
  return String(formatNumberRaw(value, digits));
}

export function slopeLabel(value: number): string {
  return String(slopeLabelRaw(value));
}
