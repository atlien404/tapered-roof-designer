/** Round an order quantity up after waste. A tiny epsilon keeps 10.0000001 from becoming 11. */
export function orderUp(net: number, wastePct = 0, step = 1): number {
  if (!(net > 0) || !Number.isFinite(net)) return 0;
  const waste = Number.isFinite(wastePct) ? Math.max(0, wastePct) : 0;
  const withWaste = net * (1 + waste / 100);
  if (!(step > 0) || !Number.isFinite(step)) return withWaste;
  const steps = Math.ceil(withWaste / step - 1e-9);
  const rounded = Math.round(steps * step * 1e6) / 1e6;
  return rounded;
}

export function positive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}
