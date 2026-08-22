import type { CSSProperties } from 'react';
import { useData } from '../../context/DataContext';
import { LegendLine, StatCard, Spinner } from '../ui';
import { InteractiveLineChart } from '../charts/InteractiveLineChart';
import { getRetailSeries, trimToRealRange, usagePerCustomer, cagrTrailing, pctChangeTrailing } from '../../lib/deriveView';
import { indexTo100 } from '../../lib/chartMath';
import { STATE_NAMES } from '../../lib/states';
import { SECTOR_LABELS } from '../../lib/eiaData';

export function UsageSection() {
  const { bulk, primary, sector, capability, capabilityLoading } = useData();
  if (!bulk) return null;

  const primaryName = STATE_NAMES[primary];
  const customersRaw = getRetailSeries(bulk, primary, sector, 'customers');
  const salesRaw = getRetailSeries(bulk, primary, sector, 'sales');
  const priceRaw = getRetailSeries(bulk, primary, sector, 'price');

  const { years: custYears, values: custValues } = trimToRealRange(bulk.years, customersRaw);
  const salesForCustYears = custYears.map((y) => salesRaw[bulk.years.indexOf(y)]);
  const usageRaw = usagePerCustomer(salesForCustYears, custValues);

  const custIdx = indexTo100(custValues);
  const usageIdx = indexTo100(usageRaw);

  const priceCagr5 = cagrTrailing(priceRaw);
  const priceTail = priceRaw.filter((v): v is number => v != null).slice(-6);
  const loadCagr5 = cagrTrailing(salesRaw);
  const loadChange5 = pctChangeTrailing(salesRaw);
  const salesTailYears = bulk.years.slice(-6);

  const cap = capability[primary];
  const capLoading = capabilityLoading[primary];
  const capYears = cap?.years ?? [];
  const capAll = capYears.map((y) => cap!.byYear[y].all);
  const capCagr5 = capAll.length ? cagrTrailing(capAll.map((v) => v)) : null;
  const capTail = capAll.slice(-6);

  const sectorLabel = SECTOR_LABELS[sector].toLowerCase();

  return (
    <section id="sec-usage" className="section">
      <p className="section-intro">
        How many customers {primaryName} has in this sector, and how much each one uses, over time.
      </p>

      <div className="card">
        <div className="legend-row" style={{ marginBottom: 16 }}>
          <LegendLine color="var(--c-primary)" label="Customers (indexed)" />
          <LegendLine color="var(--c-elec)" label="Usage per customer (indexed)" />
        </div>
        {custYears.length < 2 ? (
          <div style={{ color: 'var(--c-ink-muted-2)', fontSize: 13, padding: '24px 0' }}>
            EIA hasn't published a consistent per-year customer count for this sector/state yet.
          </div>
        ) : (
          <InteractiveLineChart
            years={custYears}
            width={900}
            height={220}
            padTop={20}
            padBottom={40}
            padLeft={10}
            padRight={10}
            series={[
              {
                key: 'customers', label: 'Customers', color: 'var(--c-primary)', values: custIdx, strokeWidth: 2.5,
                format: (v, i) => v.toFixed(1) + ' idx · ' + Math.round(custValues[i]).toLocaleString() + ' customers',
              },
              {
                key: 'usage', label: 'Usage per customer', color: 'var(--c-elec)', values: usageIdx, strokeWidth: 2.5,
                format: (v, i) => v.toFixed(1) + ' idx · ' + (usageRaw[i] == null ? '—' : Math.round(usageRaw[i]!).toLocaleString() + ' kWh/yr'),
              },
            ]}
          />
        )}
      </div>
      <p className="caption-italic">
        Real EIA data — customer counts are only reported consistently from 2016 onward, so this trend starts there rather than at {bulk.years[0]}.
      </p>

      <div style={{ marginTop: 32 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-ink-soft)', marginBottom: 14 }}>
          {primaryName}, last 5 years — average annual change
        </div>
        <div className="stat-grid-3">
          <StatCard
            label="Electricity price"
            value={priceCagr5 == null ? '—' : (priceCagr5 >= 0 ? '+' : '') + priceCagr5.toFixed(1) + '%/yr'}
            nominal={priceTail.length >= 2 ? `${priceTail[0].toFixed(2)}¢ → ${priceTail[priceTail.length - 1].toFixed(2)}¢/kWh` : undefined}
            accent="var(--c-elec)"
          />
          <StatCard
            label="Load added (annualized)"
            value={loadCagr5 == null ? '—' : (loadCagr5 >= 0 ? '+' : '') + loadCagr5.toFixed(1) + '%/yr'}
            nominal={loadChange5 == null ? undefined : `total ${sectorLabel} sales, ${salesTailYears[0]}–${salesTailYears[salesTailYears.length - 1]}: ${loadChange5 >= 0 ? '+' : ''}${loadChange5.toFixed(1)}%`}
            accent="var(--c-primary)"
          />
          {capLoading && !capAll.length ? (
            <div className="stat-card stat-card--accent" style={{ '--accent': 'var(--c-coal)' } as CSSProperties}>
              <div className="stat-label">Generation capacity added</div>
              <Spinner label="Loading…" />
            </div>
          ) : (
            <StatCard
              label="Generation capacity added"
              value={capCagr5 == null ? '—' : (capCagr5 >= 0 ? '+' : '') + capCagr5.toFixed(1) + '%/yr'}
              nominal={capTail.length >= 2 ? `${(capTail[0] / 1000).toFixed(1)} GW → ${(capTail[capTail.length - 1] / 1000).toFixed(1)} GW` : undefined}
              accent="var(--c-coal)"
            />
          )}
        </div>
        <p className="caption-italic">All three figures are real EIA data for {primaryName} — price and load from retail-sales, capacity from EIA-860 net summer capability.</p>
      </div>
    </section>
  );
}
