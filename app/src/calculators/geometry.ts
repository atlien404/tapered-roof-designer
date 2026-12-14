export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Exterior perimeter of a union of axis-aligned rectangles, in feet. */
export function unionPerimeter(rects: Rect[]): number {
  const list = (rects || []).filter((r) => r && r.w > 0 && r.h > 0);
  if (!list.length) return 0;
  const xs = uniqueCoords(list.flatMap((r) => [r.x, r.x + r.w]));
  const ys = uniqueCoords(list.flatMap((r) => [r.y, r.y + r.h]));
  let length = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    const mid = (x0 + x1) / 2;
    for (const y of ys) {
      if (covered(list, mid, y + 1e-6) !== covered(list, mid, y - 1e-6)) length += x1 - x0;
    }
  }
  for (let j = 0; j < ys.length - 1; j++) {
    const y0 = ys[j];
    const y1 = ys[j + 1];
    const mid = (y0 + y1) / 2;
    for (const x of xs) {
      if (covered(list, x + 1e-6, mid) !== covered(list, x - 1e-6, mid)) length += y1 - y0;
    }
  }
  return length;
}

function covered(rects: Rect[], x: number, y: number): boolean {
  return rects.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
}

function uniqueCoords(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const value of sorted) {
    if (!out.length || Math.abs(value - out[out.length - 1]) > 1e-8) out.push(value);
  }
  return out;
}
