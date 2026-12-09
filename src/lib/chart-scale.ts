// Axis helpers for the SVG charts.

export type NiceScale = { min: number; max: number; ticks: number[] };

/** Round step (1, 2, 2.5 or 5 times a power of ten) that gives about `count` intervals over the range. */
function niceStep(range: number, count: number): number {
  const raw = range / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / magnitude;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * magnitude;
}

/** Axis range extended to round numbers, with ticks on them. A flat range still gets a usable axis. */
export function niceScale(min: number, max: number, count = 4): NiceScale {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, ticks: [0, 1] };
  if (min > max) return niceScale(max, min, count);
  if (min === max) {
    if (min === 0) return { min: 0, max: 1, ticks: [0, 1] };
    const pad = Math.abs(min) * 0.1;
    return niceScale(min - pad, max + pad, count);
  }
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  // Multiplying (not accumulating) keeps floats like 0.1 + 0.2 out of the labels.
  for (let i = 0; lo + i * step <= hi + step / 2; i++)
    ticks.push(Math.round((lo + i * step) * 1e6) / 1e6);
  return { min: lo, max: hi, ticks };
}

/** Indices of about `count` evenly spaced labels, always including the first and the last position. */
export function tickIndices(length: number, count: number): number[] {
  if (length <= 0) return [];
  if (count < 2) return [0];
  if (length <= count) return Array.from({ length }, (_, i) => i);
  const indices = new Set<number>();
  for (let i = 0; i < count; i++) indices.add(Math.round((i * (length - 1)) / (count - 1)));
  return [...indices];
}
