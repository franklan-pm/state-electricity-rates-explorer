/** Full inclusive year range spanning every array passed in — the common x-domain for a multi-series chart. */
export function unionYearRange(...yearArrays: number[][]): number[] {
  const all = yearArrays.flat();
  if (!all.length) return [];
  const min = Math.min(...all);
  const max = Math.max(...all);
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/** Reindexes a (sourceYears, sourceValues) series onto commonYears, filling gaps with null. */
export function alignToYears(commonYears: number[], sourceYears: number[], sourceValues: number[]): (number | null)[] {
  const map = new Map<number, number>();
  sourceYears.forEach((y, i) => map.set(y, sourceValues[i]));
  return commonYears.map((y) => (map.has(y) ? map.get(y)! : null));
}
