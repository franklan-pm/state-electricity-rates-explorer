import { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { LegendDot, LegendLine, Spinner } from '../ui';
import { InteractiveStackedArea } from '../charts/InteractiveStackedArea';
import { InteractiveLineChart } from '../charts/InteractiveLineChart';
import { unionYearRange, alignToYears } from '../../lib/alignYears';
import { STATE_NAMES } from '../../lib/states';
import type { CapabilityYear } from '../../lib/eiaData';

function renewShare(y: CapabilityYear): number {
  return y.all ? ((y.wind + y.solar + y.hydro + y.geo + y.otherRenew) / y.all) * 100 : 0;
}

export function GenerationSection() {
  const { primary, capability, capabilityLoading } = useData();
  const primaryName = STATE_NAMES[primary];

  const cap = capability[primary];
  const us = capability['US'];
  const loading = (capabilityLoading[primary] && !cap?.years.length) || (capabilityLoading['US'] && !us?.years.length);

  const years = cap?.years ?? [];
  const bands = useMemo(() => {
    if (!cap || !years.length) return null;
    return [
      { key: 'gas', label: 'Gas', color: 'var(--c-gas)', values: years.map((y) => cap.byYear[y].gas) },
      { key: 'coal', label: 'Coal', color: 'var(--c-coal)', values: years.map((y) => cap.byYear[y].coal) },
      { key: 'nuclear', label: 'Nuclear', color: 'var(--c-nuclear)', values: years.map((y) => cap.byYear[y].nuclear) },
      { key: 'wind', label: 'Wind', color: 'var(--c-wind)', values: years.map((y) => cap.byYear[y].wind) },
      { key: 'solar', label: 'Solar', color: 'var(--c-solar)', values: years.map((y) => cap.byYear[y].solar) },
      { key: 'hydro', label: 'Hydro', color: 'var(--c-hydro)', values: years.map((y) => cap.byYear[y].hydro) },
      { key: 'other', label: 'Other renew.', color: 'var(--c-other-renew)', values: years.map((y) => cap.byYear[y].geo + cap.byYear[y].otherRenew) },
    ];
  }, [cap, years]);

  const commonYears = useMemo(() => unionYearRange(cap?.years ?? [], us?.years ?? []), [cap, us]);
  const renewA = useMemo(
    () => (cap ? alignToYears(commonYears, cap.years, cap.years.map((y) => renewShare(cap.byYear[y]))) : commonYears.map(() => null)),
    [cap, commonYears]
  );
  const renewUs = useMemo(
    () => (us ? alignToYears(commonYears, us.years, us.years.map((y) => renewShare(us.byYear[y]))) : commonYears.map(() => null)),
    [us, commonYears]
  );
  const renewNow = years.length ? renewShare(cap!.byYear[years[years.length - 1]]) : null;

  return (
    <section id="sec-gen" className="section">
      <p className="section-intro" style={{ maxWidth: 680 }}>
        Where {primaryName}'s power comes from, and how that's shifted over time. This is a whole-grid view — it isn't broken out by sector.
      </p>

      {loading ? (
        <div className="card"><Spinner label="Loading generation-capacity history…" /></div>
      ) : (
        <div className="grid-2" style={{ marginBottom: 14 }}>
          <div className="card">
            <div style={{ marginBottom: 16 }}>
              <div className="card-title">Capacity mix over time</div>
              <div className="legend-row">
                <LegendDot color="var(--c-gas)" label="Gas" small />
                <LegendDot color="var(--c-coal)" label="Coal" small />
                <LegendDot color="var(--c-nuclear)" label="Nuclear" small />
                <LegendDot color="var(--c-wind)" label="Wind" small />
                <LegendDot color="var(--c-solar)" label="Solar" small />
                <LegendDot color="var(--c-hydro)" label="Hydro" small />
                <LegendDot color="var(--c-other-renew)" label="Other renew." small />
              </div>
            </div>
            {bands ? (
              <>
                <InteractiveStackedArea years={years} bands={bands} width={480} height={200} format={(v) => (v / 1000).toFixed(1)} unitLabel="GW" />
                <div className="year-axis"><span>{years[0]}</span><span>{years[years.length - 1]}</span></div>
              </>
            ) : (
              <div style={{ color: 'var(--c-ink-muted-2)', fontSize: 13 }}>No capacity data available for this state.</div>
            )}
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <div className="card-title">Renewable share of capacity</div>
                <div className="stat-value-sm tabular-nums">{renewNow == null ? '—' : renewNow.toFixed(1) + '%'}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                <LegendLine color="var(--c-wind)" label={primaryName} />
                <LegendLine color="var(--c-us)" label="US average" dashed />
              </div>
            </div>
            <InteractiveLineChart
              years={commonYears}
              width={480}
              height={140}
              padTop={10}
              padBottom={20}
              padLeft={10}
              padRight={10}
              showYearLabels={false}
              yDomain={[0, Math.max(1, ...(renewA.filter((v): v is number => v != null)), ...(renewUs.filter((v): v is number => v != null)))]}
              series={[
                { key: 'us', label: 'US average', color: 'var(--c-us)', values: renewUs, dashed: true, strokeWidth: 2, format: (v) => v.toFixed(1) + '%' },
                { key: 'primary', label: primaryName, color: 'var(--c-wind)', values: renewA, strokeWidth: 2.5, format: (v) => v.toFixed(1) + '%' },
              ]}
            />
            <div className="year-axis"><span>{commonYears[0]}</span><span>{commonYears[commonYears.length - 1]}</span></div>
          </div>
        </div>
      )}
      <p className="caption-italic">
        Real EIA data throughout — net summer generating capacity by energy source (Form EIA-860), {years[0] ?? ''}–{years[years.length - 1] ?? ''}. "Other renewable" groups geothermal, biomass, and wood/waste capacity.
      </p>
    </section>
  );
}
