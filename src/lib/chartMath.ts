export function scaleY(v: number, min: number, max: number, h: number, padTop: number, padBottom: number): number {
  const usable = h - padTop - padBottom;
  if (max === min) return h - padBottom;
  return padTop + usable * (1 - (v - min) / (max - min));
}

/** Builds an SVG line path from a value array, skipping nulls (gaps render as breaks). */
export function linePath(
  values: (number | null)[],
  w: number,
  h: number,
  padTop: number,
  padBottom: number,
  padLeft: number,
  padRight: number,
  minOverride?: number,
  maxOverride?: number
): string {
  const nums = values.filter((v): v is number => typeof v === 'number');
  if (nums.length === 0) return '';
  const min = minOverride ?? Math.min(...nums);
  const max = maxOverride ?? Math.max(...nums);
  const n = values.length;
  const usableW = w - padLeft - padRight;
  let d = '';
  let started = false;
  values.forEach((v, i) => {
    const x = padLeft + (usableW * i) / Math.max(n - 1, 1);
    if (v == null) {
      started = false;
      return;
    }
    const y = scaleY(v, min, max, h, padTop, padBottom);
    d += (!started ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    started = true;
  });
  return d.trim();
}

/** Stacked area paths (bottom-anchored) for a set of parallel series. */
export function stackedAreaPaths(
  seriesArr: number[][],
  w: number,
  h: number,
  padTop: number,
  padBottom: number,
  padLeft: number,
  padRight: number,
  maxOverride?: number
): string[] {
  const n = seriesArr[0]?.length ?? 0;
  if (n === 0) return seriesArr.map(() => '');
  const totals: number[] = [];
  for (let i = 0; i < n; i++) totals.push(seriesArr.reduce((a, s) => a + (s[i] || 0), 0));
  const max = maxOverride ?? Math.max(...totals, 1);
  let cum = new Array(n).fill(0);
  const usableW = w - padLeft - padRight;
  const paths: string[] = [];
  for (const series of seriesArr) {
    const top = series.map((v, i) => cum[i] + (v || 0));
    let d = '';
    top.forEach((v, i) => {
      const x = padLeft + (usableW * i) / Math.max(n - 1, 1);
      const y = scaleY(v, 0, max, h, padTop, padBottom);
      d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    });
    for (let i = n - 1; i >= 0; i--) {
      const x = padLeft + (usableW * i) / Math.max(n - 1, 1);
      const y = scaleY(cum[i], 0, max, h, padTop, padBottom);
      d += 'L' + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    }
    d += 'Z';
    paths.push(d);
    cum = top;
  }
  return paths;
}

export function areaUnderLine(
  values: number[],
  w: number,
  h: number,
  padTop: number,
  padBottom: number,
  padLeft: number,
  padRight: number,
  min: number,
  max: number
): string {
  const n = values.length;
  const usableW = w - padLeft - padRight;
  let d = '';
  values.forEach((v, i) => {
    const x = padLeft + (usableW * i) / Math.max(n - 1, 1);
    const y = scaleY(v, min, max, h, padTop, padBottom);
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
  });
  d += `L${(padLeft + usableW).toFixed(1)},${(h - padBottom).toFixed(1)} L${padLeft.toFixed(1)},${(h - padBottom).toFixed(1)} Z`;
  return d;
}

export function indexTo100(values: (number | null)[]): (number | null)[] {
  const base = values.find((v): v is number => typeof v === 'number');
  if (base == null || base === 0) return values.map(() => null);
  return values.map((v) => (v == null ? null : (v / base) * 100));
}

export function cagrPct(first: number, last: number, periods: number): number {
  if (periods <= 0 || !first) return 0;
  return (Math.pow(last / first, 1 / periods) - 1) * 100;
}

export function pctChange(first: number, last: number): number {
  if (!first) return 0;
  return ((last - first) / first) * 100;
}
