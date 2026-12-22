// Axis scale helpers shared by the 2D and 3D charts. Pure, unit-tested in tests/chart-scale.test.ts.

// Round the axis maximum up to 1, 1.5, 2, 2.5 or 5 x 10^n so ticks are readable.
export const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 5, 10].find((f) => f * p >= v) ?? 10) * p;
};
// Gridlines at a round step (1, 2, 2.5 or 5 x 10^n) giving 3-5 intervals, e.g. 1500 -> 0/500/1000/1500.
export const axisTicks = (max: number) => {
  const p = 10 ** Math.floor(Math.log10(max));
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map((f) => f * p);
  const step =
    steps.find((st) => Math.abs(max / st - Math.round(max / st)) < 1e-9 && max / st >= 3 && max / st <= 5) ?? max / 4;
  return Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
};
export const fmt = (v: number) =>
  Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}`;
