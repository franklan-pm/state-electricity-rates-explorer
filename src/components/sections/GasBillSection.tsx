import { useMemo, useState } from 'react';
import { useData } from '../../context/DataContext';
import { LegendLine } from '../ui';
import { StateMap } from '../StateMap';
import { InteractiveLineChart } from '../charts/InteractiveLineChart';
import { getRetailSeries, fmtMoney } from '../../lib/deriveView';
import { indexTo100 } from '../../lib/chartMath';
import { STATE_CODES, STATE_NAMES } from '../../lib/states';

interface BillSegment { key: string; color: string; widthPct: number; label: string; value: string }

/**
 * The colored bar needs `overflow: hidden` on its row for the rounded-corner split — but an absolutely
 * positioned tooltip inside that row gets clipped by the same overflow. So hover state lives here, one
 * level up, and the tooltip renders as a sibling of the clipped row instead of a child of it.
 */
function HoverBillBar({ segments }: { segments: BillSegment[] }) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  let cursorPct = 0;
  const positioned = segments.map((s) => {
    const centerPct = cursorPct + s.widthPct / 2;
    cursorPct += s.widthPct;
    return { ...s, centerPct };
  });
  const hovered = positioned.find((s) => s.key === hoverKey);

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', height: 28, borderRadius: 6, overflow: 'hidden', width: '100%' }}>
        {segments.map((s) => (
          <div
            key={s.key}
            style={{ background: s.color, width: s.widthPct + '%', cursor: 'default' }}
            onMouseEnter={() => setHoverKey(s.key)}
            onMouseLeave={() => setHoverKey((k) => (k === s.key ? null : k))}
          />
        ))}
      </div>
      {hovered && (
        <div
          style={{
            position: 'absolute', bottom: '100%', left: `${hovered.centerPct}%`, transform: 'translateX(-50%)', marginBottom: 8,
            background: '#1c1c22', color: '#fff', fontSize: 12, padding: '6px 10px', borderRadius: 8,
            whiteSpace: 'nowrap', pointerEvents: 'none', zIndex: 5, boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
          }}
        >
          {hovered.label}: <strong>{hovered.value}</strong>
        </div>
      )}
    </div>
  );
}

export function GasBillSection() {
  const { bulk, primary } = useData();
  if (!bulk) return null;

  const primaryName = STATE_NAMES[primary];
  const elecPrice = getRetailSeries(bulk, primary, 'RES', 'price');
  const gasPriceSeries = bulk.years.map((y) => bulk.gasPrice[primary]?.[y] ?? null);
  const elecIdx = indexTo100(elecPrice);
  const gasIdx = indexTo100(gasPriceSeries);

  const gasMapData = useMemo(() => {
    const out: Record<string, number> = {};
    for (const code of STATE_CODES) {
      const latestYear = bulk.years[bulk.years.length - 1];
      const v = bulk.gasPrice[code]?.[latestYear];
      if (v != null) out[code] = v;
    }
    return out;
  }, [bulk]);

  const bill = bulk.bill[primary];
  const usBill = bulk.bill['US'];
  const billYear = bulk.billYearByState[primary] ?? bulk.billYearByState['US'];

  const primaryElecPct = bill?.combinedMonthly ? (bill.elecMonthly! / bill.combinedMonthly) * 100 : 50;
  const primaryGasPct = 100 - primaryElecPct;
  const usElecPct = usBill?.combinedMonthly ? (usBill.elecMonthly! / usBill.combinedMonthly) * 100 : 50;
  const usGasPct = 100 - usElecPct;

  return (
    <section id="sec-gas" className="section">
      <p className="section-intro" style={{ maxWidth: 680 }}>
        Most homes pay for gas along with electricity. Here's how {primaryName}'s residential gas price compares to its electricity rate — and what the two add up to.
      </p>

      <div className="grid-2-wide" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="legend-row" style={{ marginBottom: 16 }}>
            <LegendLine color="var(--c-elec)" label="Electricity (indexed)" />
            <LegendLine color="var(--c-gas)" label="Natural gas (indexed)" />
          </div>
          <InteractiveLineChart
            years={bulk.years}
            width={560}
            height={220}
            padTop={15}
            padBottom={30}
            padLeft={8}
            padRight={8}
            series={[
              {
                key: 'gas', label: 'Natural gas', color: 'var(--c-gas)', values: gasIdx, strokeWidth: 2.5,
                format: (v, i) => v.toFixed(0) + ' idx · ' + (gasPriceSeries[i] == null ? '—' : '$' + gasPriceSeries[i]!.toFixed(2) + '/Mcf'),
              },
              {
                key: 'elec', label: 'Electricity', color: 'var(--c-elec)', values: elecIdx, strokeWidth: 2.5,
                format: (v, i) => v.toFixed(0) + ' idx · ' + (elecPrice[i] == null ? '—' : elecPrice[i]!.toFixed(2) + '¢/kWh'),
              },
            ]}
          />
        </div>
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Gas price by state, {bulk.years[bulk.years.length - 1]}</div>
          <StateMap
            data={gasMapData}
            colorFrom="oklch(96% 0.03 60)"
            colorTo="oklch(60% 0.16 55)"
            highlightCode={primary}
            interactive={false}
            width={400}
            height={230}
            valueFormat={(v) => '$' + v.toFixed(2) + '/Mcf'}
            dateFormat={() => String(bulk.years[bulk.years.length - 1])}
          />
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
          <div className="legend-row" style={{ gap: 14 }}>
            <LegendLine color="var(--c-elec)" label="Electricity" />
            <LegendLine color="var(--c-gas)" label="Natural gas" />
          </div>
          <div style={{ display: 'flex', gap: 28 }}>
            <div>
              <div className="stat-label" style={{ marginBottom: 0 }}>{primaryName}</div>
              <div className="stat-value-sm tabular-nums">{fmtMoney(bill?.combinedMonthly ?? null)}/mo</div>
            </div>
            <div>
              <div className="stat-label" style={{ marginBottom: 0 }}>US average</div>
              <div className="stat-value-sm tabular-nums">{fmtMoney(usBill?.combinedMonthly ?? null)}/mo</div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{primaryName}</div>
            <HoverBillBar
              segments={[
                { key: 'elec', color: 'var(--c-elec)', widthPct: primaryElecPct, label: `Electricity, ${billYear ?? ''}`, value: fmtMoney(bill?.elecMonthly ?? null) + '/mo' },
                { key: 'gas', color: 'var(--c-gas)', widthPct: primaryGasPct, label: `Natural gas, ${billYear ?? ''}`, value: fmtMoney(bill?.gasMonthly ?? null) + '/mo' },
              ]}
            />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>US average</div>
            <HoverBillBar
              segments={[
                { key: 'elec', color: 'var(--c-elec)', widthPct: usElecPct, label: `Electricity, ${billYear ?? ''}`, value: fmtMoney(usBill?.elecMonthly ?? null) + '/mo' },
                { key: 'gas', color: 'var(--c-gas)', widthPct: usGasPct, label: `Natural gas, ${billYear ?? ''}`, value: fmtMoney(usBill?.gasMonthly ?? null) + '/mo' },
              ]}
            />
          </div>
        </div>
        <p className="caption">
          These figures are pinned to {billYear ?? '—'}, the most recent year with complete data across the sources this estimate is built from.
        </p>
      </div>
    </section>
  );
}
