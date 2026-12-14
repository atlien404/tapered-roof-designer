/** Display helpers for feet, inches, and slope. */

export function formatInches(value, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const v = Math.abs(value);
  const rounded = Math.round(v * 8) / 8;
  const whole = Math.floor(rounded + 1e-8);
  const eighths = Math.round((rounded - whole) * 8);
  const names = ["", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8"];
  let frac;
  if (eighths === 0) frac = `${whole}"`;
  else if (eighths === 8) frac = `${whole + 1}"`;
  else if (whole === 0) frac = `${names[eighths]}"`;
  else frac = `${whole} ${names[eighths]}"`;
  const dec = v.toFixed(digits);
  return `${sign}${dec} in (${sign}${frac})`;
}

export function formatInchesShort(value) {
  if (!Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const v = Math.abs(value);
  const rounded = Math.round(v * 8) / 8;
  let whole = Math.floor(rounded + 1e-8);
  let eighths = Math.round((rounded - whole) * 8);
  if (eighths === 8) {
    whole += 1;
    eighths = 0;
  }
  const names = ["", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8"];
  if (eighths === 0) return `${sign}${whole}"`;
  if (whole === 0) return `${sign}${names[eighths]}"`;
  return `${sign}${whole} ${names[eighths]}"`;
}

export function formatFeet(ft) {
  if (!Number.isFinite(ft)) return "—";
  const sign = ft < 0 ? "-" : "";
  let v = Math.abs(ft);
  let whole = Math.floor(v + 1e-8);
  let inches = Math.round((v - whole) * 12);
  if (inches === 12) {
    whole += 1;
    inches = 0;
  }
  return `${sign}${whole}'-${inches}"`;
}

export function slopeLabel(slope) {
  const known = [
    [0.125, '1/8"'],
    [0.1875, '3/16"'],
    [0.25, '1/4"'],
    [0.375, '3/8"'],
    [0.5, '1/2"'],
    [1, '1"'],
  ];
  for (const [v, label] of known) {
    if (Math.abs(v - slope) < 1e-6) return `${label} / ft`;
  }
  if (!Number.isFinite(slope)) return "—";
  return `${slope.toFixed(3)}" / ft`;
}

export function formatNumber(n, digits = 1) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
