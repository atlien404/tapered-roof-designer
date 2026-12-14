import type { Job, LowSide, RoofSection } from './types';

export interface EnginePoint {
  id: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function lowEdgeFromSide(sections: RoofSection[], side: LowSide): EnginePoint | null {
  if (!side || !sections.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const section of sections) {
    minX = Math.min(minX, section.x);
    minY = Math.min(minY, section.y);
    maxX = Math.max(maxX, section.x + section.w);
    maxY = Math.max(maxY, section.y + section.h);
  }
  if (!Number.isFinite(minX)) return null;
  if (side === 'bottom') return { id: 'low-edge', name: 'Low eave', x1: minX, y1: minY, x2: maxX, y2: minY };
  if (side === 'top') return { id: 'low-edge', name: 'Low eave', x1: minX, y1: maxY, x2: maxX, y2: maxY };
  if (side === 'left') return { id: 'low-edge', name: 'Low eave', x1: minX, y1: minY, x2: minX, y2: maxY };
  return { id: 'low-edge', name: 'Low eave', x1: maxX, y1: minY, x2: maxX, y2: maxY };
}

export function jobToEngineInput(job: Job) {
  const low = lowEdgeFromSide(job.sections, job.lowSide);
  return {
    name: job.name,
    sections: job.sections,
    drains: job.drains,
    scuppers: job.scuppers,
    curbs: job.curbs,
    lowEdges: low ? [low] : [],
    design: job.design,
  };
}
