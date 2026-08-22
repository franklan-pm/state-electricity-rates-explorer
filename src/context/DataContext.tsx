import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchBulkData, fetchCapability, type BulkData, type CapabilityEntry, type SectorId } from '../lib/eiaData';
import { EiaApiError, clearStoredApiKey, getStoredApiKey, storeApiKey, verifyApiKey } from '../lib/eiaClient';

type Status = 'no-key' | 'verifying' | 'loading' | 'ready' | 'error';
type DataSource = 'demo' | 'live' | null;

interface DemoPayload {
  generatedAt: string;
  bulk: BulkData;
  capability: Record<string, CapabilityEntry>;
}

interface DataContextValue {
  status: Status;
  error: string | null;
  bulk: BulkData | null;
  apiKey: string;
  setApiKey: (key: string) => Promise<void>;
  logOutKey: () => void;
  retry: () => void;

  dataSource: DataSource;
  demoGeneratedAt: string | null;
  demoAvailable: boolean | null;
  useOwnKeyInstead: () => void;
  useDemoDataInstead: () => void;

  primary: string;
  stateB: string;
  sector: SectorId;
  mapMetric: 'price' | 'renew';
  selectPrimary: (code: string) => void;
  setStateB: (code: string) => void;
  setSector: (s: SectorId) => void;
  setMapMetric: (m: 'price' | 'renew') => void;

  capability: Record<string, CapabilityEntry | undefined>;
  capabilityLoading: Record<string, boolean>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKeyState] = useState(getStoredApiKey());
  const [status, setStatus] = useState<Status>(apiKey ? 'loading' : 'no-key');
  const [error, setError] = useState<string | null>(null);
  const [bulk, setBulk] = useState<BulkData | null>(null);
  const [dataSource, setDataSource] = useState<DataSource>(null);
  const [demoGeneratedAt, setDemoGeneratedAt] = useState<string | null>(null);
  const [demoAvailable, setDemoAvailable] = useState<boolean | null>(null);

  const [primary, setPrimary] = useState('CA');
  const [stateB, setStateBState] = useState('');
  const [sector, setSector] = useState<SectorId>('RES');
  const [mapMetric, setMapMetric] = useState<'price' | 'renew'>('price');

  const [capability, setCapability] = useState<Record<string, CapabilityEntry | undefined>>({});
  const [capabilityLoading, setCapabilityLoading] = useState<Record<string, boolean>>({});

  const load = useCallback(async (key: string) => {
    setStatus('loading');
    setError(null);
    try {
      const data = await fetchBulkData(key);
      setBulk(data);
      setDataSource('live');
      setStatus('ready');
    } catch (e) {
      const msg = e instanceof EiaApiError ? e.message : 'Could not reach the EIA API. Check your connection and try again.';
      setError(msg);
      setStatus('error');
    }
  }, []);

  const tryLoadDemoData = useCallback(async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}demo-data.json`);
      if (!res.ok) throw new Error('no demo data published');
      const payload = (await res.json()) as DemoPayload;
      setBulk(payload.bulk);
      setCapability(payload.capability);
      setDemoGeneratedAt(payload.generatedAt);
      setDataSource('demo');
      setDemoAvailable(true);
      setStatus('ready');
    } catch {
      // No pre-built demo dataset available (e.g. local dev without running generate-demo-data) — fall back to the API-key gate.
      setDemoAvailable(false);
      setStatus('no-key');
    }
  }, []);

  useEffect(() => {
    if (apiKey) load(apiKey);
    else tryLoadDemoData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setApiKey = useCallback(async (key: string) => {
    setStatus('verifying');
    setError(null);
    const ok = await verifyApiKey(key);
    if (!ok) {
      setError('That API key was rejected by EIA. Double-check it and try again.');
      setStatus('no-key');
      return;
    }
    storeApiKey(key);
    setApiKeyState(key);
    await load(key);
  }, [load]);

  const logOutKey = useCallback(() => {
    clearStoredApiKey();
    setApiKeyState('');
    setBulk(null);
    setCapability({});
    setDataSource(null);
    tryLoadDemoData();
  }, [tryLoadDemoData]);

  const useOwnKeyInstead = useCallback(() => {
    setBulk(null);
    setCapability({});
    setDataSource(null);
    setStatus('no-key');
  }, []);

  const useDemoDataInstead = useCallback(() => {
    tryLoadDemoData();
  }, [tryLoadDemoData]);

  const retry = useCallback(() => {
    if (apiKey) load(apiKey);
    else tryLoadDemoData();
  }, [apiKey, load, tryLoadDemoData]);

  // Lazy-fetch capacity/capability series for whichever states are on screen (live mode only —
  // the demo dataset already ships every state's capability data, so there's nothing to fetch).
  useEffect(() => {
    if (status !== 'ready' || !apiKey || dataSource !== 'live') return;
    const needed = new Set(['US', primary]);
    if (stateB) needed.add(stateB);
    needed.forEach((code) => {
      if (capability[code] || capabilityLoading[code]) return;
      setCapabilityLoading((s) => ({ ...s, [code]: true }));
      fetchCapability(apiKey, code)
        .then((entry) => setCapability((s) => ({ ...s, [code]: entry })))
        .catch(() => setCapability((s) => ({ ...s, [code]: { years: [], byYear: {} } })))
        .finally(() => setCapabilityLoading((s) => ({ ...s, [code]: false })));
    });
  }, [status, apiKey, dataSource, primary, stateB]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectPrimary = useCallback((code: string) => {
    setPrimary(code);
    setStateBState((b) => (b === code ? '' : b));
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      status, error, bulk, apiKey, setApiKey, logOutKey, retry,
      dataSource, demoGeneratedAt, demoAvailable, useOwnKeyInstead, useDemoDataInstead,
      primary, stateB, sector, mapMetric,
      selectPrimary, setStateB: setStateBState, setSector, setMapMetric,
      capability, capabilityLoading,
    }),
    [status, error, bulk, apiKey, setApiKey, logOutKey, retry, dataSource, demoGeneratedAt, demoAvailable, useOwnKeyInstead, useDemoDataInstead, primary, stateB, sector, mapMetric, selectPrimary, capability, capabilityLoading]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
