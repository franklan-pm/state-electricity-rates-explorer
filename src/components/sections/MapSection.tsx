import { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { StateMap } from '../StateMap';
import { PillGroup } from '../ui';
import { STATE_CODES, STATE_NAMES } from '../../lib/states';
import { latestRetailValue } from '../../lib/deriveView';

export function MapSection() {
  const { bulk, primary, mapMetric, setMapMetric, selectPrimary } = useData();
  if (!bulk) return null;

  const { mapData, mapYear } = useMemo(() => {
    const out: Record<string, number> = {};
    const yearOut: Record<string, number> = {};
    for (const code of STATE_CODES) {
      if (mapMetric === 'price') {
        const v = latestRetailValue(bulk, code, 'RES', 'price');
        if (v) { out[code] = v.value; yearOut[code] = v.year; }
      } else {
        const g = bulk.genMix[code];
        if (g) { out[code] = g.renew; yearOut[code] = g.year; }
      }
    }
    return { mapData: out, mapYear: yearOut };
  }, [bulk, mapMetric]);

  const values = Object.values(mapData);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const fmt = (v: number) => (mapMetric === 'price' ? v.toFixed(1) + '¢' : v.toFixed(0) + '%');

  const primaryPrice = latestRetailValue(bulk, primary, 'RES', 'price');
  const primaryRenew = bulk.genMix[primary];
  const selectedValueLabel = mapMetric === 'price'
    ? (primaryPrice ? primaryPrice.value.toFixed(2) + '¢/kWh' : '—')
    : (primaryRenew ? primaryRenew.renew.toFixed(1) + '% renewable' : '—');

  const colorFrom = mapMetric === 'price' ? 'oklch(95% 0.025 72)' : 'oklch(96% 0.02 165)';
  const colorTo = mapMetric === 'price' ? 'oklch(58% 0.12 72)' : 'oklch(50% 0.15 165)';

  return (
    <section id="sec-map" className="section">
      <p className="section-intro">
        Pick a state to see what's happening with electricity there — price, demand, and where the power comes from.
      </p>

      <div className="card card--shadow">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
          <PillGroup
            options={['price', 'renew'] as const}
            value={mapMetric}
            onChange={setMapMetric}
            labels={{ price: 'Price', renew: 'Renewable share' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 12, color: 'var(--c-ink-muted-2)' }}>{values.length ? fmt(min) : ''}</span>
            <div style={{ width: 160, height: 8, borderRadius: 999, background: `linear-gradient(90deg, ${colorFrom}, ${colorTo})` }} />
            <span style={{ fontSize: 12, color: 'var(--c-ink-muted-2)' }}>{values.length ? fmt(max) : ''}</span>
          </div>
        </div>

        <StateMap
          data={mapData}
          colorFrom={colorFrom}
          colorTo={colorTo}
          highlightCode={primary}
          highlightColor="var(--c-primary-ring)"
          interactive
          onSelect={selectPrimary}
          width={900}
          height={460}
          valueFormat={fmt}
          dateFormat={(code) => (mapYear[code] != null ? String(mapYear[code]) : undefined)}
        />

        <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', background: 'var(--c-primary-soft)', borderRadius: 12 }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--c-primary)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-primary-label)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Selected state
            </div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {STATE_NAMES[primary]}{' '}
              <span style={{ fontWeight: 500, color: 'var(--c-ink-muted-1)', fontSize: 15 }}>· {selectedValueLabel}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
