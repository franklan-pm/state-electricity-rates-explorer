const BASE = 'https://api.eia.gov/v2';
const API_KEY_STORAGE = 'eia-dashboard-api-key';
const CACHE_PREFIX = 'eia-dashboard-cache:';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h — EIA annual series rarely change intra-day

export function getStoredApiKey(): string {
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

export function storeApiKey(key: string) {
  localStorage.setItem(API_KEY_STORAGE, key.trim());
}

export function clearStoredApiKey() {
  localStorage.removeItem(API_KEY_STORAGE);
}

export class EiaApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'EiaApiError';
    this.status = status;
  }
}

export interface EiaRow {
  period: string;
  [key: string]: string | number | null;
}

interface RawParams {
  route: string;
  dataColumns: string[];
  facets?: Record<string, string[]>;
  frequency?: string;
  start?: string;
  end?: string;
  length?: number;
  offset?: number;
  sort?: { column: string; direction: 'asc' | 'desc' };
}

function buildUrl(params: RawParams, apiKey: string): string {
  const url = new URL(`${BASE}/${params.route}/data/`);
  url.searchParams.set('api_key', apiKey);
  params.dataColumns.forEach((c) => url.searchParams.append('data[]', c));
  if (params.facets) {
    for (const [key, values] of Object.entries(params.facets)) {
      values.forEach((v) => url.searchParams.append(`facets[${key}][]`, v));
    }
  }
  if (params.frequency) url.searchParams.set('frequency', params.frequency);
  if (params.start) url.searchParams.set('start', params.start);
  if (params.end) url.searchParams.set('end', params.end);
  url.searchParams.set('length', String(params.length ?? 5000));
  url.searchParams.set('offset', String(params.offset ?? 0));
  const sort = params.sort ?? { column: 'period', direction: 'asc' as const };
  url.searchParams.set('sort[0][column]', sort.column);
  url.searchParams.set('sort[0][direction]', sort.direction);
  return url.toString();
}

function cacheKey(params: RawParams): string {
  return CACHE_PREFIX + JSON.stringify(params);
}

function readCache(key: string): EiaRow[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; rows: EiaRow[] };
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.rows;
  } catch {
    return null;
  }
}

function writeCache(key: string, rows: EiaRow[]) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), rows }));
  } catch {
    // localStorage full/unavailable — degrade silently, requests just won't be cached
  }
}

/**
 * Fetch every row for a query, paginating past EIA's 5000-row cap when needed.
 * Facet arrays can hold every state at once — EIA aggregates by the facets you
 * request, so one call covers all 51 states + DC (+ US) rather than 51 calls.
 */
export async function fetchRows(params: RawParams, apiKey: string): Promise<EiaRow[]> {
  const key = cacheKey(params);
  const cached = readCache(key);
  if (cached) return cached;

  const rows: EiaRow[] = [];
  let offset = 0;
  const pageSize = params.length ?? 5000;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const url = buildUrl({ ...params, length: pageSize, offset }, apiKey);
    const res = await fetch(url);
    if (!res.ok) {
      let detail = '';
      try {
        const body = await res.json();
        detail = body?.error?.message || body?.error || JSON.stringify(body);
      } catch {
        detail = res.statusText;
      }
      if (res.status === 403 || res.status === 401) {
        throw new EiaApiError('Invalid or missing EIA API key.', res.status);
      }
      throw new EiaApiError(`EIA API request failed (${res.status}): ${detail}`, res.status);
    }
    const json = await res.json();
    const data = json?.response?.data as EiaRow[] | undefined;
    if (!data) throw new EiaApiError('Unexpected EIA API response shape.');
    rows.push(...data);
    const total = Number(json?.response?.total ?? data.length);
    offset += data.length;
    if (data.length === 0 || offset >= total || offset >= 20000) break;
  }

  writeCache(key, rows);
  return rows;
}

export async function verifyApiKey(apiKey: string): Promise<boolean> {
  try {
    const url = buildUrl(
      { route: 'electricity/retail-sales', dataColumns: ['price'], facets: { stateid: ['CA'], sectorid: ['RES'] }, frequency: 'annual', length: 1 },
      apiKey
    );
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}
