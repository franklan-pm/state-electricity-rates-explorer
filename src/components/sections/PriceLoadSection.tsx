import { useData } from '../../context/DataContext';
import { PillGroup, LegendLine, Spinner } from '../ui';
import { InteractiveLineChart } from '../charts/InteractiveLineChart';
import { SECTOR_IDS, SECTOR_LABELS } from '../../lib/eiaData';
import { getRetailSeries, latestRetailValue, pctChangeSeries } from '../../lib/deriveView';
import { pctChange } from '../../lib/chartMath';
import { STATE_NAMES } from '../../lib/states';

export function PriceLoadSection() {
  const { bulk, primary, sector, setSector, capability, capabilityLoading } = useData();
  if (!bulk) return null;

  const priceSeries = getRetailSeries(bulk, primary, sector, 'price');
  const salesSeries = getRetailSeries(bulk, primary, sector, 'sales');
  const priceNow = latestRetailValue(bulk, primary, sector, 'price');
  const priceChangePct = pctChangeSeries(priceSeries);

  const cap = capability[primary];
  const capLoading = capabilityLoading[primary];
  const capYears = cap?.years ?? [];
  const capAll = capYears.map((y) => cap!.byYear[y].all);
  const capChangePct = capAll.length >= 2 ? pctChange(capAll[0], capAll[capAll.length - 1]) : null;

  const sectorLabel = SECTOR_LABELS[sector].toLowerCase();
  const primaryName = STATE_NAMES[primary];

  return (
    <section id="sec-price" className="section">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <p className="section-intro" style={{ marginBottom: 0 }}>
          {primaryName}'s residential electricity price and total load, over time.
        </p>
        <PillGroup options={SECTOR_IDS} value={sector} onChange={setSector} labels={SECTOR_LABELS} />
      </div>

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">{priceNow ? priceNow.year : ''} {sectorLabel} price</div>
          <div className="stat-value tabular-nums">{priceNow ? priceNow.value.toFixed(2) + '¢/kWh' : '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Change since {bulk.years[0]}</div>
          <div className="stat-value tabular-nums">{priceChangePct == null ? '—' : (priceChangePct >= 0 ? '+' : '') + priceChangePct.toFixed(0) + '%'}</div>
        </div>
      </div>

      <div className="card">
        <div className="legend-row" style={{ marginBottom: 16 }}>
          <LegendLine color="var(--c-elec)" label={`${SECTOR_LABELS[sector]} price (¢/kWh)`} />
          <LegendLine color="var(--c-primary)" dashed label={`Total load, ${sectorLabel} (million kWh sold)`} />
        </div>
        <InteractiveLineChart
          years={bulk.years}
          width={900}
          height={260}
          independentScale
          series={[
            { key: 'price', label: 'Residential price', color: 'var(--c-elec)', values: priceSeries, strokeWidth: 3, format: (v) => v.toFixed(2) + '¢/kWh' },
            { key: 'load', label: 'Total load', color: 'var(--c-primary)', values: salesSeries, dashed: true, format: (v) => Math.round(v).toLocaleString() + ' M kWh' },
          ]}
        />
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="card-title">Total generation capacity, over time</div>
            <div className="card-subtitle">How much power {primaryName}'s grid can produce (net summer capacity, MW)</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div className="stat-label" style={{ whiteSpace: 'nowrap' }}>Change since {capYears[0] ?? '—'}</div>
            <div className="stat-value-sm tabular-nums">{capChangePct == null ? '—' : (capChangePct >= 0 ? '+' : '') + capChangePct.toFixed(0) + '%'}</div>
          </div>
        </div>
        {capLoading && !capAll.length ? (
          <Spinner label="Loading generating-capacity history…" />
        ) : (
          <>
            <InteractiveLineChart
              years={capYears}
              width={900}
              height={200}
              padTop={15}
              padBottom={20}
              series={[
                {
                  key: 'capacity', label: 'Total capacity', color: 'var(--c-primary)', values: capAll, strokeWidth: 2.5, fillArea: true,
                  format: (v) => (v / 1000).toFixed(1) + ' GW',
                },
              ]}
            />
            <p className="caption">
              Real EIA data — net summer generating capacity by state (Form EIA-860, via <code>electricity/state-electricity-profiles/capability</code>), all fuels.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
