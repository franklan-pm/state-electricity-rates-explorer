import type { BulkData, RetailPoint, SectorId } from './eiaData';

export function latestRetailValue(
  bulk: BulkData,
  code: string,
  sector: SectorId,
  field: keyof RetailPoint
): { value: number; year: number } | null {
  const bySector = bulk.retail[code]?.[sector];
  if (!bySector) return null;
  for (let i = bulk.years.length - 1; i >= 0; i--) {
    const y = bulk.years[i];
    const v = bySector[y]?.[field];
    if (v != null) return { value: v, year: y };
  }
  return null;
}

export function getRetailSeries(
  bulk: BulkData,
  code: string,
  sector: SectorId,
  field: keyof RetailPoint
): (number | null)[] {
  const bySector = bulk.retail[code]?.[sector];
  return bulk.years.map((y) => bySector?.[y]?.[field] ?? null);
}

/**
 * Trims a (years, values) pair down to the final unbroken run of non-null values — e.g. EIA
 * customer counts have a stray isolated 2008-09 data point ahead of a real gap, then report
 * consistently from 2016 on; we want the latter, not a line that breaks across that old gap.
 */
export function trimToRealRange(years: number[], values: (number | null)[]): { years: number[]; values: number[] } {
  let lastNull = -1;
  for (let i = 0; i < values.length; i++) if (values[i] == null) lastNull = i;
  const start = lastNull + 1;
  if (start >= values.length) return { years: [], values: [] };
  return { years: years.slice(start), values: values.slice(start) as number[] };
}

export function firstLastNonNull(values: (number | null)[]): { first: number; last: number } | null {
  const nums = values.filter((v): v is number => typeof v === 'number');
  if (nums.length < 2) return null;
  return { first: nums[0], last: nums[nums.length - 1] };
}

export function pctChangeSeries(values: (number | null)[]): number | null {
  const fl = firstLastNonNull(values);
  if (!fl || !fl.first) return null;
  return ((fl.last - fl.first) / fl.first) * 100;
}

/** Annualized % change over the trailing `n` real points (defaults to last 6, i.e. a 5-year span). */
export function cagrTrailing(values: (number | null)[], n = 6): number | null {
  const nums = values.filter((v): v is number => typeof v === 'number');
  if (nums.length < 2) return null;
  const tail = nums.slice(-n);
  const periods = tail.length - 1;
  if (periods <= 0 || !tail[0]) return null;
  return (Math.pow(tail[tail.length - 1] / tail[0], 1 / periods) - 1) * 100;
}

/** Total (non-annualized) % change over the trailing `n` real points — the nominal counterpart to cagrTrailing. */
export function pctChangeTrailing(values: (number | null)[], n = 6): number | null {
  const nums = values.filter((v): v is number => typeof v === 'number');
  if (nums.length < 2) return null;
  const tail = nums.slice(-n);
  if (tail.length < 2 || !tail[0]) return null;
  return ((tail[tail.length - 1] - tail[0]) / tail[0]) * 100;
}

export function usagePerCustomer(sales: (number | null)[], customers: (number | null)[]): (number | null)[] {
  return sales.map((s, i) => {
    const c = customers[i];
    if (s == null || c == null || c === 0) return null;
    return (s * 1e6) / c; // sales is million kWh -> kWh; customers is a count
  });
}

export function fmtPct(v: number | null, digits = 0): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return (v >= 0 ? '+' : '') + v.toFixed(digits) + '%';
}

export function fmtMoney(v: number | null): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return '$' + Math.round(v).toLocaleString();
}
