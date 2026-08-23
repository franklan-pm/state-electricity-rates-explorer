import { fetchRows, type EiaRow } from './eiaClient';
import { STATE_CODES, gasDuoArea } from './states';

export type SectorId = 'ALL' | 'RES' | 'COM' | 'IND';
export const SECTOR_IDS: SectorId[] = ['ALL', 'RES', 'COM', 'IND'];
export const SECTOR_LABELS: Record<SectorId, string> = {
  ALL: 'All sectors',
  RES: 'Residential',
  COM: 'Commercial',
  IND: 'Industrial',
};

const ALL_AREAS = [...STATE_CODES, 'US'];
const CURRENT_YEAR = new Date().getFullYear();
const EARLIEST_YEAR = 2001;

export interface RetailPoint {
  price: number | null; // cents/kWh
  sales: number | null; // million kWh
  customers: number | null;
  revenue: number | null; // million $
}

export interface CapabilityYear {
  all: number; gas: number; coal: number; nuclear: number;
  hydro: number; wind: number; solar: number; geo: number; otherRenew: number;
}

export interface GenMixSnapshot { gas: number; coal: number; nuclear: number; renew: number; year: number }

export interface BulkData {
  years: number[]; // full annual domain, e.g. 2001..2025
  retail: Record<string, Record<SectorId, Record<number, RetailPoint>>>;
  gasPrice: Record<string, Record<number, number | null>>;
  gasPriceForwardFilled: Record<string, boolean>;
  genMix: Record<string, GenMixSnapshot>;
  billYearByState: Record<string, number | null>;
  bill: Record<string, { elecMonthly: number | null; gasMonthly: number | null; combinedMonthly: number | null }>;
}

function toNum(v: string | number | null | undefined): number | null {
  if (v == null) return null;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function yearRange(start: number, end: number): number[] {
  const out: number[] = [];
  for (let y = start; y <= end; y++) out.push(y);
  return out;
}

export async function fetchBulkData(apiKey: string): Promise<BulkData> {
  const [retailRows, gasPriceRows, genMixRows, gasConsRows, gasCustRows] = await Promise.all([
    fetchRows(
      {
        route: 'electricity/retail-sales',
        dataColumns: ['price', 'sales', 'customers', 'revenue'],
        facets: { stateid: ALL_AREAS, sectorid: SECTOR_IDS },
        frequency: 'annual',
        start: String(EARLIEST_YEAR),
        end: String(CURRENT_YEAR),
      },
      apiKey
    ),
    fetchRows(
      {
        route: 'natural-gas/pri/sum',
        dataColumns: ['value'],
        facets: { duoarea: ALL_AREAS.map(gasDuoArea), process: ['PRS'] },
        frequency: 'annual',
        start: String(EARLIEST_YEAR),
        end: String(CURRENT_YEAR),
      },
      apiKey
    ),
    fetchRows(
      {
        route: 'electricity/electric-power-operational-data',
        dataColumns: ['generation'],
        facets: { location: STATE_CODES, sectorid: ['99'], fueltypeid: ['ALL', 'NG', 'COW', 'NUC', 'AOR', 'HYC'] },
        frequency: 'annual',
        start: String(CURRENT_YEAR - 3),
        end: String(CURRENT_YEAR),
      },
      apiKey
    ),
    fetchRows(
      {
        route: 'natural-gas/cons/sum',
        dataColumns: ['value'],
        facets: { duoarea: ALL_AREAS.map(gasDuoArea), process: ['VRS'] },
        frequency: 'annual',
        start: String(CURRENT_YEAR - 4),
        end: String(CURRENT_YEAR),
      },
      apiKey
    ),
    fetchRows(
      {
        route: 'natural-gas/cons/num',
        dataColumns: ['value'],
        facets: { duoarea: ALL_AREAS.map(gasDuoArea), process: ['VN3'] },
        frequency: 'annual',
        start: String(CURRENT_YEAR - 4),
        end: String(CURRENT_YEAR),
      },
      apiKey
    ),
  ]);

  // ---- retail sales: state -> sector -> year -> point ----
  const retail: BulkData['retail'] = {};
  let latestPriceYear = EARLIEST_YEAR;
  for (const row of retailRows as (EiaRow & { stateid: string; sectorid: string })[]) {
    const state = row.stateid;
    const sector = row.sectorid as SectorId;
    const year = parseInt(row.period, 10);
    if (!SECTOR_IDS.includes(sector)) continue;
    retail[state] ??= { ALL: {}, RES: {}, COM: {}, IND: {} } as Record<SectorId, Record<number, RetailPoint>>;
    retail[state][sector][year] = {
      price: toNum(row.price as any),
      sales: toNum(row.sales as any),
      customers: toNum(row.customers as any),
      revenue: toNum(row.revenue as any),
    };
    if (sector === 'RES' && retail[state][sector][year]?.price != null && year > latestPriceYear) {
      latestPriceYear = year;
    }
  }

  const years = yearRange(EARLIEST_YEAR, latestPriceYear);

  // ---- gas price: state -> year -> value, with trailing-null forward fill ----
  const gasPriceRaw: Record<string, Record<number, number | null>> = {};
  for (const row of gasPriceRows as (EiaRow & { duoarea: string })[]) {
    const code = row.duoarea === 'NUS' ? 'US' : row.duoarea.slice(1);
    const year = parseInt(row.period, 10);
    gasPriceRaw[code] ??= {};
    gasPriceRaw[code][year] = toNum(row.value as any);
  }
  const gasPrice: BulkData['gasPrice'] = {};
  const gasPriceForwardFilled: Record<string, boolean> = {};
  for (const code of ALL_AREAS) {
    const series = gasPriceRaw[code] ?? {};
    const filled: Record<number, number | null> = {};
    let last: number | null = null;
    let didFill = false;
    for (const y of years) {
      if (series[y] != null) {
        filled[y] = series[y];
        last = series[y];
      } else if (last != null && y === years[years.length - 1]) {
        filled[y] = last; // forward-fill only a missing final year, mirrors EIA publication lag
        didFill = true;
      } else {
        filled[y] = series[y] ?? null;
      }
    }
    gasPrice[code] = filled;
    gasPriceForwardFilled[code] = didFill;
  }

  // ---- generation mix snapshot: state -> latest available year with a full fuel set ----
  const genMixByStateYear: Record<string, Record<number, Record<string, number>>> = {};
  for (const row of genMixRows as (EiaRow & { location: string; fueltypeid: string })[]) {
    const year = parseInt(row.period, 10);
    genMixByStateYear[row.location] ??= {};
    genMixByStateYear[row.location][year] ??= {};
    genMixByStateYear[row.location][year][row.fueltypeid] = toNum(row.generation as any) ?? 0;
  }
  const genMix: BulkData['genMix'] = {};
  for (const code of STATE_CODES) {
    const byYear = genMixByStateYear[code] ?? {};
    const candidateYears = Object.keys(byYear).map(Number).sort((a, b) => b - a);
    const y = candidateYears.find((yr) => byYear[yr].ALL) ?? candidateYears[0];
    const f = y != null ? byYear[y] : undefined;
    const total = f?.ALL || 0;
    // EIA's AOR ("all renewables") fuel-type code excludes conventional hydro — add HYC back in
    // so "renewable share" here means the same thing a reader expects (and the same thing the
    // capacity-based renewable share in the Generation section already means).
    genMix[code] = total
      ? { gas: ((f!.NG || 0) / total) * 100, coal: ((f!.COW || 0) / total) * 100, nuclear: ((f!.NUC || 0) / total) * 100, renew: (((f!.AOR || 0) + (f!.HYC || 0)) / total) * 100, year: y! }
      : { gas: 0, coal: 0, nuclear: 0, renew: 0, year: y ?? CURRENT_YEAR };
  }

  // ---- combined monthly bill: pick most recent year with complete gas+elec data, per state ----
  const gasConsByStateYear: Record<string, Record<number, number>> = {};
  for (const row of gasConsRows as (EiaRow & { duoarea: string })[]) {
    const code = row.duoarea === 'NUS' ? 'US' : row.duoarea.slice(1);
    gasConsByStateYear[code] ??= {};
    gasConsByStateYear[code][parseInt(row.period, 10)] = toNum(row.value as any) ?? NaN;
  }
  const gasCustByStateYear: Record<string, Record<number, number>> = {};
  for (const row of gasCustRows as (EiaRow & { duoarea: string })[]) {
    const code = row.duoarea === 'NUS' ? 'US' : row.duoarea.slice(1);
    gasCustByStateYear[code] ??= {};
    gasCustByStateYear[code][parseInt(row.period, 10)] = toNum(row.value as any) ?? NaN;
  }

  const bill: BulkData['bill'] = {};
  const billYearByState: BulkData['billYearByState'] = {};
  for (const code of ALL_AREAS) {
    const candidateYears = yearRange(CURRENT_YEAR - 4, CURRENT_YEAR).reverse();
    let chosen: number | null = null;
    for (const y of candidateYears) {
      const cons = gasConsByStateYear[code]?.[y];
      const cust = gasCustByStateYear[code]?.[y];
      const gp = gasPriceRaw[code]?.[y];
      const elec = retail[code]?.RES?.[y];
      if (cons && cust && gp != null && elec?.revenue != null && elec?.customers != null) {
        chosen = y;
        break;
      }
    }
    billYearByState[code] = chosen;
    if (chosen == null) {
      bill[code] = { elecMonthly: null, gasMonthly: null, combinedMonthly: null };
      continue;
    }
    const elec = retail[code].RES[chosen];
    const elecMonthly = (elec.revenue! * 1e6) / elec.customers! / 12;
    const cons = gasConsByStateYear[code][chosen]; // MMcf
    const cust = gasCustByStateYear[code][chosen];
    const gp = gasPriceRaw[code][chosen]!; // $/Mcf
    const gasMonthly = (cons * 1000 * gp) / cust / 12;
    bill[code] = { elecMonthly, gasMonthly, combinedMonthly: elecMonthly + gasMonthly };
  }

  return { years, retail, gasPrice, gasPriceForwardFilled, genMix, billYearByState, bill };
}

export type CapabilityEntry = { years: number[]; byYear: Record<number, CapabilityYear> };

const CAPABILITY_ENERGY_SOURCES = ['ALL', 'NG', 'COL', 'NUC', 'HYC', 'WND', 'SOL', 'GEO', 'OBM', 'WOO'];

function shapeCapabilityRows(rows: EiaRow[]): Record<string, CapabilityEntry> {
  const byState: Record<string, Record<number, CapabilityYear>> = {};
  for (const row of rows as (EiaRow & { energysourceid: string; stateId: string })[]) {
    const state = row.stateId;
    const year = parseInt(row.period, 10);
    byState[state] ??= {};
    byState[state][year] ??= { all: 0, gas: 0, coal: 0, nuclear: 0, hydro: 0, wind: 0, solar: 0, geo: 0, otherRenew: 0 };
    const v = toNum(row.capability as any) ?? 0;
    const y = byState[state][year];
    switch (row.energysourceid) {
      case 'ALL': y.all = v; break;
      case 'NG': y.gas = v; break;
      case 'COL': y.coal = v; break;
      case 'NUC': y.nuclear = v; break;
      case 'HYC': y.hydro = v; break;
      case 'WND': y.wind = v; break;
      case 'SOL': y.solar = v; break;
      case 'GEO': y.geo += v; break;
      case 'OBM': y.otherRenew += v; break;
      case 'WOO': y.otherRenew += v; break;
    }
  }
  const out: Record<string, CapabilityEntry> = {};
  for (const [state, byYear] of Object.entries(byState)) {
    out[state] = { years: Object.keys(byYear).map(Number).sort((a, b) => a - b), byYear };
  }
  return out;
}

export async function fetchCapability(apiKey: string, stateCode: string): Promise<CapabilityEntry> {
  const rows = await fetchRows(
    {
      route: 'electricity/state-electricity-profiles/capability',
      dataColumns: ['capability'],
      facets: { stateId: [stateCode], producertypeid: ['TOT'], energysourceid: CAPABILITY_ENERGY_SOURCES },
      frequency: 'annual',
      start: String(EARLIEST_YEAR),
      end: String(CURRENT_YEAR),
    },
    apiKey
  );
  return shapeCapabilityRows(rows)[stateCode] ?? { years: [], byYear: {} };
}

/** Every state's + the US average's capability series in one batched call — used to pre-build the static demo dataset. */
export async function fetchAllCapabilities(apiKey: string): Promise<Record<string, CapabilityEntry>> {
  const rows = await fetchRows(
    {
      route: 'electricity/state-electricity-profiles/capability',
      dataColumns: ['capability'],
      facets: { stateId: [...STATE_CODES, 'US'], producertypeid: ['TOT'], energysourceid: CAPABILITY_ENERGY_SOURCES },
      frequency: 'annual',
      start: String(EARLIEST_YEAR),
      end: String(CURRENT_YEAR),
    },
    apiKey
  );
  return shapeCapabilityRows(rows);
}
