/**
 * Phone pitch math.
 *
 * Vectors are "up" in the device frame: +Z out of the screen, +Y toward the
 * top, +X toward the right. A phone lying face up on a level surface reads
 * about (0, 0, 1). Native iOS and some mobile browsers report the opposite
 * sign; callers flip the raw sample so this module always sees "up".
 *
 * Roof pitch X/12 is X inches of rise per 12 inches of run, which is also
 * inches of rise per foot. Low-slope taper (1/4 in/ft) is only about 1.2°.
 */

export interface Vec {
  x: number;
  y: number;
  z: number;
}

export interface PitchReading {
  degrees: number;
  /** Rise in inches per 12 inches of run. Same number as inches per foot. */
  risePer12: number;
  /** risePer12 rounded to the nearest 1/2. */
  risePer12Rounded: number;
  /** Percent slope, 100 * rise/run. */
  percent: number;
  /** Inches of rise per foot. Equal to risePer12, kept for the taper screen. */
  inPerFt: number;
  label: string;
}

/** Factory field slopes, inches per foot. Must match js/panel-series.js. */
export const FIELD_SLOPE_IN_PER_FT = [0.125, 0.1875, 0.25, 0.5] as const;

const DEG = 180 / Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalize(v: Vec): Vec | null {
  const mag = Math.hypot(v.x, v.y, v.z);
  if (!(mag > 1e-8) || !Number.isFinite(mag)) return null;
  return { x: v.x / mag, y: v.y / mag, z: v.z / mag };
}

export function angleBetween(a: Vec, b: Vec): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  const dot = clamp(na.x * nb.x + na.y * nb.y + na.z * nb.z, -1, 1);
  return (Math.acos(dot) * 180) / Math.PI;
}

/**
 * DeviceOrientation beta/gamma in degrees, converted to an up-vector.
 * (0, 0) is face up. beta 90 is the phone standing upright, top toward the sky.
 */
export function upVectorFromOrientation(betaDeg: number, gammaDeg: number): Vec {
  const b = (betaDeg * Math.PI) / 180;
  const g = (gammaDeg * Math.PI) / 180;
  return {
    x: Math.sin(g),
    y: Math.sin(b) * Math.cos(g),
    z: Math.cos(b) * Math.cos(g),
  };
}

/**
 * If a face-up calibration read a negative Z, the sensor is reporting down.
 * Flip so the rest of the math sees up.
 */
export function asUpVector(reading: Vec, levelReading: Vec | null): Vec {
  if (levelReading && levelReading.z < 0) {
    return { x: -reading.x, y: -reading.y, z: -reading.z };
  }
  return reading;
}

/** Degrees the phone's back has tilted off the calibrated level plane. */
export function layFlatDegrees(up: Vec, levelUp: Vec | null): number {
  const ref = levelUp ?? { x: 0, y: 0, z: 1 };
  return angleBetween(up, ref);
}

/**
 * Elevation of the back camera (looking out -Z) above the horizon, in degrees.
 * Positive means the camera is looking up the slope.
 */
export function sightElevationDegrees(up: Vec): number {
  const n = normalize(up);
  if (!n) return 0;
  return Math.asin(clamp(-n.z, -1, 1)) * DEG;
}

/** Roll of the screen, degrees. 0 when the top of the phone points up. */
export function rollDegrees(up: Vec): number {
  return Math.atan2(up.x, up.y) * DEG;
}

export function smoothVector(prev: Vec | null, next: Vec, alpha: number): Vec {
  if (!prev) return { ...next };
  const a = clamp(Number.isFinite(alpha) ? alpha : 0, 0, 1);
  return {
    x: prev.x + a * (next.x - prev.x),
    y: prev.y + a * (next.y - prev.y),
    z: prev.z + a * (next.z - prev.z),
  };
}

export function formatHalfPitch(risePer12: number): string {
  if (!Number.isFinite(risePer12)) return '—';
  const rounded = Math.round(risePer12 * 2) / 2;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text}/12`;
}

export function pitchFromDegrees(degrees: number): PitchReading {
  const deg = Number.isFinite(degrees) ? Math.abs(degrees) : 0;
  const capped = Math.min(deg, 89);
  const tan = Math.tan((capped * Math.PI) / 180);
  const rise = 12 * tan;
  const risePer12Rounded = Math.round(rise * 2) / 2;
  return {
    degrees: deg,
    risePer12: rise,
    risePer12Rounded,
    percent: tan * 100,
    inPerFt: rise,
    label: formatHalfPitch(rise),
  };
}

export function pitchFromRise(risePer12: number): PitchReading {
  const rise = Number.isFinite(risePer12) ? Math.max(0, risePer12) : 0;
  const degrees = Math.atan(rise / 12) * DEG;
  const rounded = Math.round(rise * 2) / 2;
  return {
    degrees,
    risePer12: rise,
    risePer12Rounded: rounded,
    percent: (rise / 12) * 100,
    inPerFt: rise,
    label: formatHalfPitch(rise),
  };
}

export function nearestFieldSlope(inPerFt: number): number {
  const value = Number.isFinite(inPerFt) ? Math.max(0, inPerFt) : 0;
  let best: number = FIELD_SLOPE_IN_PER_FT[0];
  let bestD = Infinity;
  for (const slope of FIELD_SLOPE_IN_PER_FT) {
    const d = Math.abs(slope - value);
    if (d < bestD) {
      best = slope;
      bestD = d;
    }
  }
  return best;
}

/** Steep-slope shingles usually start around 2/12. Below that, taper is the better tool. */
export function isSteepPitch(risePer12: number): boolean {
  return risePer12 >= 2;
}
