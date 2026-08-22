import { useData } from '../../context/DataContext';
import { LegendCircle } from '../ui';
import { InteractiveLineChart, type ChartSeries } from '../charts/InteractiveLineChart';
import { getRetailSeries, trimToRealRange, usagePerCustomer } from '../../lib/deriveView';
import { indexTo100 } from '../../lib/chartMath';
import { unionYearRange, alignToYears } from '../../lib/alignYears';
import { STATE_CODES, STATE_NAMES } from '../../lib/states';
import type { CapabilityYear } from '../../lib/eiaData';

function renewShare(y: CapabilityYear): number {
  return y.all ? ((y.wind + y.solar + y.hydro + y.geo + y.otherRenew) / y.all) * 100 : 0;
}

function threeSeries(
  primaryName: string, stateBName: string,
  a: (number | null)[], b: (number | null)[], us: (number | null)[],
  format: (v: number) => string
): ChartSeries[] {
  return [
    { key: 'us', label: 'US average', color: 'var(--c-us)', values: us, dashed: true, strokeWidth: 2, format },
    { key: 'b', label: stateBName, color: 'var(--c-stateB)', values: b, strokeWidth: 2.5, format },
    { key: 'a', label: primaryName, color: 'var(--c-primary)', values: a, strokeWidth: 2.5, format },
  ];
}

export function CompareSection() {
  const { bulk, primary, stateB, setStateB, sector, capability } = useData();
  if (!bulk) return null;

  const primaryName = STATE_NAMES[primary];
  const hasStateB = !!stateB;
  const stateBName = hasStateB ? STATE_NAMES[stateB] : '';

  const stateOptions = STATE_CODES.filter((c) => c !== primary)
    .map((code) => ({ code, name: STATE_NAMES[code] }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // --- price: already aligned to bulk.years for every state ---
  const aPrice = getRetailSeries(bulk, primary, sector, 'price');
  const bPrice = hasStateB ? getRetailSeries(bulk, stateB, sector, 'price') : bulk.years.map(() => null);
  const usPrice = getRetailSeries(bulk, 'US', sector, 'price');

  // --- renewable share of capacity: capability years can differ per state, so align onto a common axis ---
  const capA = capability[primary];
  const capB = hasStateB ? capability[stateB] : undefined;
  const capUs = capability['US'];
  const renewYears = unionYearRange(capA?.years ?? [], capB?.years ?? [], capUs?.years ?? []);
  const alignRenew = (cap?: { years: number[]; byYear: Record<number, CapabilityYear> }) =>
    cap ? alignToYears(renewYears, cap.years, cap.years.map((y) => renewShare(cap.byYear[y]))) : renewYears.map(() => null);
  const aRenew = alignRenew(capA);
  const bRenew = alignRenew(capB);
  const usRenew = alignRenew(capUs);

  // --- usage per customer: each state's "real" customer-count range can start in a different year ---
  const bulkData = bulk;
  function usageSeriesFor(code: string) {
    const sales = getRetailSeries(bulkData, code, sector, 'sales');
    const cust = getRetailSeries(bulkData, code, sector, 'customers');
    const { years, values } = trimToRealRange(bulkData.years, cust);
    const salesForYears = years.map((y) => sales[bulkData.years.indexOf(y)]);
    return { years, idx: indexTo100(usagePerCustomer(salesForYears, values)) };
  }
  const aUsage = usageSeriesFor(primary);
  const bUsage = hasStateB ? usageSeriesFor(stateB) : { years: [], idx: [] };
  const usUsage = usageSeriesFor('US');
  const usageYears = unionYearRange(aUsage.years, bUsage.years, usUsage.years);
  const aUsageIdx = alignToYears(usageYears, aUsage.years, aUsage.idx.map((v) => v ?? NaN)).map((v) => (Number.isNaN(v as number) ? null : v));
  const bUsageIdx = alignToYears(usageYears, bUsage.years, bUsage.idx.map((v) => v ?? NaN)).map((v) => (Number.isNaN(v as number) ? null : v));
  const usUsageIdx = alignToYears(usageYears, usUsage.years, usUsage.idx.map((v) => v ?? NaN)).map((v) => (Number.isNaN(v as number) ? null : v));

  const priceDomainVals = [...aPrice, ...bPrice, ...usPrice].filter((v): v is number => v != null);
  const priceDomain: [number, number] = priceDomainVals.length ? [Math.min(...priceDomainVals), Math.max(...priceDomainVals)] : [0, 1];

  const renewDomainVals = [...aRenew, ...bRenew, ...usRenew].filter((v): v is number => v != null);
  const renewDomain: [number, number] = [0, Math.max(1, ...renewDomainVals)];

  const usageDomainVals = [...aUsageIdx, ...bUsageIdx, ...usUsageIdx].filter((v): v is number => v != null);
  const usageDomain: [number, number] = usageDomainVals.length ? [Math.min(...usageDomainVals), Math.max(...usageDomainVals)] : [0, 1];

  return (
    <section id="sec-compare" className="section">
      <p className="section-intro" style={{ marginBottom: 20 }}>See how {primaryName} stacks up against somewhere else.</p>

      <div className="state-select-row" style={{ marginBottom: 24 }}>
        {hasStateB && (
          <div className="chip">
            <span>Comparing:</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className="legend-circle" style={{ background: 'var(--c-primary)' }} />{primaryName}</span>
            <span style={{ color: 'var(--c-ink-muted-3)' }}>vs</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className="legend-circle" style={{ background: 'var(--c-stateB)' }} />{stateBName}</span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <label className="state-field-label">State A</label>
          <div className="state-a-pill">{primaryName}</div>
          <label className="state-field-label" style={{ marginLeft: 6 }}>State B</label>
          <select className="select-input" value={stateB} onChange={(e) => setStateB(e.target.value)}>
            <option value="">Choose a state</option>
            {stateOptions.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </div>
      </div>

      {hasStateB ? (
        <div>
          <div className="legend-row" style={{ marginBottom: 16 }}>
            <LegendCircle color="var(--c-primary)" label={primaryName} />
            <LegendCircle color="var(--c-stateB)" label={stateBName} />
            <LegendCircle color="var(--c-us)" label="US average" />
          </div>
          <div className="stat-grid-3">
            <div className="card card--sm">
              <div className="card-title" style={{ marginBottom: 12 }}>Residential price</div>
              <InteractiveLineChart
                years={bulk.years}
                width={320}
                height={160}
                padTop={10}
                padBottom={25}
                padLeft={8}
                padRight={8}
                showYearLabels={false}
                yDomain={priceDomain}
                series={threeSeries(primaryName, stateBName, aPrice, bPrice, usPrice, (v) => v.toFixed(2) + '¢/kWh')}
              />
            </div>
            <div className="card card--sm">
              <div className="card-title" style={{ marginBottom: 12 }}>Renewable share of capacity</div>
              <InteractiveLineChart
                years={renewYears}
                width={320}
                height={160}
                padTop={10}
                padBottom={25}
                padLeft={8}
                padRight={8}
                showYearLabels={false}
                yDomain={renewDomain}
                series={threeSeries(primaryName, stateBName, aRenew, bRenew, usRenew, (v) => v.toFixed(1) + '%')}
              />
            </div>
            <div className="card card--sm">
              <div className="card-title" style={{ marginBottom: 12 }}>Usage per customer (idx.)</div>
              <InteractiveLineChart
                years={usageYears}
                width={320}
                height={160}
                padTop={10}
                padBottom={25}
                padLeft={8}
                padRight={8}
                showYearLabels={false}
                yDomain={usageDomain}
                series={threeSeries(primaryName, stateBName, aUsageIdx, bUsageIdx, usUsageIdx, (v) => v.toFixed(1) + ' idx')}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="empty-state">Choose a state above to see how it compares with {primaryName}.</div>
      )}
    </section>
  );
}
