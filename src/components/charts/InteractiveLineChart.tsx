import { useMemo, useRef, useState } from 'react';
import { scaleY } from '../../lib/chartMath';

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  values: (number | null)[]; // must be the same length as `years`
  dashed?: boolean;
  strokeWidth?: number;
  fillArea?: boolean;
  /** Formats the value for the hover tooltip; receives the value and its index into `years`. */
  format?: (v: number, idx: number) => string;
}

interface Props {
  years: number[];
  series: ChartSeries[];
  width?: number;
  height?: number;
  padTop?: number;
  padBottom?: number;
  padLeft?: number;
  padRight?: number;
  /** Each series scaled to its own min/max (matches the design's independently-normalized price/load overlay). */
  independentScale?: boolean;
  yDomain?: [number, number];
  showAxis?: boolean;
  showYearLabels?: boolean;
  defaultFormat?: (v: number) => string;
}

export function InteractiveLineChart({
  years, series, width = 900, height = 260, padTop = 20, padBottom = 40, padLeft = 60, padRight = 20,
  independentScale = false, yDomain, showAxis = true, showYearLabels = true, defaultFormat = (v) => v.toFixed(2),
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const n = years.length;
  const usableW = width - padLeft - padRight;

  const domains = useMemo<[number, number][]>(() => {
    if (independentScale) {
      return series.map((s) => {
        const nums = s.values.filter((v): v is number => typeof v === 'number');
        return nums.length ? [Math.min(...nums), Math.max(...nums)] : [0, 1];
      });
    }
    if (yDomain) return series.map(() => yDomain);
    const nums = series.flatMap((s) => s.values).filter((v): v is number => typeof v === 'number');
    const d: [number, number] = nums.length ? [Math.min(...nums), Math.max(...nums)] : [0, 1];
    return series.map(() => d);
  }, [series, independentScale, yDomain]);

  const xFor = (i: number) => padLeft + (usableW * i) / Math.max(n - 1, 1);

  const paths = useMemo(
    () =>
      series.map((s, si) => {
        const [min, max] = domains[si];
        let d = '';
        let started = false;
        s.values.forEach((v, i) => {
          if (v == null) { started = false; return; }
          const y = scaleY(v, min, max, height, padTop, padBottom);
          d += (!started ? 'M' : 'L') + xFor(i).toFixed(1) + ',' + y.toFixed(1) + ' ';
          started = true;
        });
        return d.trim();
      }),
    [series, domains, n, usableW, padLeft, height, padTop, padBottom]
  );

  const areaPaths = useMemo(
    () =>
      series.map((s, si) => {
        if (!s.fillArea) return '';
        const [min, max] = domains[si];
        let d = '';
        let firstX = 0, lastX = 0, hasAny = false;
        s.values.forEach((v, i) => {
          if (v == null) return;
          const x = xFor(i);
          const y = scaleY(v, min, max, height, padTop, padBottom);
          if (!hasAny) { d += `M${x.toFixed(1)},${y.toFixed(1)} `; firstX = x; hasAny = true; }
          else d += `L${x.toFixed(1)},${y.toFixed(1)} `;
          lastX = x;
        });
        if (!hasAny) return '';
        d += `L${lastX.toFixed(1)},${(height - padBottom).toFixed(1)} L${firstX.toFixed(1)},${(height - padBottom).toFixed(1)} Z`;
        return d;
      }),
    [series, domains, n, usableW, padLeft, height, padTop, padBottom]
  );

  function handleMove(e: React.MouseEvent<SVGRectElement>) {
    const svg = svgRef.current;
    if (!svg || n === 0) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const scale = width / rect.width;
    const svgX = (e.clientX - rect.left) * scale;
    const idx = Math.round(((svgX - padLeft) / usableW) * (n - 1));
    setHoverIdx(Math.min(n - 1, Math.max(0, idx)));
  }

  const hoverX = hoverIdx != null ? xFor(hoverIdx) : null;
  const hoverPct = hoverX != null ? (hoverX / width) * 100 : null;
  const tooltipAlign: 'left' | 'right' = hoverPct != null && hoverPct > 62 ? 'right' : 'left';

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {showAxis && <line x1={padLeft} y1={padTop} x2={padLeft} y2={height - padBottom} stroke="var(--c-card-border)" strokeWidth={1} />}
        {showAxis && <line x1={padLeft} y1={height - padBottom} x2={width - padRight} y2={height - padBottom} stroke="var(--c-card-border)" strokeWidth={1} />}
        {series.map((s, si) => s.fillArea && areaPaths[si] && <path key={s.key + '-area'} d={areaPaths[si]} fill={s.color} opacity={0.18} />)}
        {series.map((s, si) => (
          <path
            key={s.key}
            d={paths[si]}
            fill="none"
            stroke={s.color}
            strokeWidth={s.strokeWidth ?? 2.5}
            strokeDasharray={s.dashed ? '6 5' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {showYearLabels && (
          <>
            <text x={padLeft} y={height - padBottom + 20} fontSize={12} fill="var(--c-ink-muted-2)">{years[0]}</text>
            <text x={width - padRight} y={height - padBottom + 20} fontSize={12} fill="var(--c-ink-muted-2)" textAnchor="end">{years[years.length - 1]}</text>
          </>
        )}
        {hoverX != null && (
          <line x1={hoverX} y1={padTop} x2={hoverX} y2={height - padBottom} stroke="var(--c-ink-muted-3)" strokeWidth={1} strokeDasharray="3 3" />
        )}
        {hoverIdx != null &&
          series.map((s, si) => {
            const v = s.values[hoverIdx];
            if (v == null) return null;
            const [min, max] = domains[si];
            const y = scaleY(v, min, max, height, padTop, padBottom);
            return <circle key={s.key + '-dot'} cx={hoverX!} cy={y} r={4} fill={s.color} stroke="white" strokeWidth={1.5} />;
          })}
        <rect
          x={padLeft}
          y={0}
          width={Math.max(usableW, 1)}
          height={height}
          fill="transparent"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
        />
      </svg>
      {hoverIdx != null && hoverPct != null && (
        <div
          style={{
            position: 'absolute', top: 8,
            left: tooltipAlign === 'left' ? `${hoverPct}%` : undefined,
            right: tooltipAlign === 'right' ? `${100 - hoverPct}%` : undefined,
            transform: tooltipAlign === 'left' ? 'translateX(12px)' : 'translateX(-12px)',
            background: '#1c1c22', color: '#fff', fontSize: 12, padding: '9px 12px', borderRadius: 10,
            pointerEvents: 'none', fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap', zIndex: 5,
            boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 5 }}>{years[hoverIdx]}</div>
          {series.map((s) => {
            const v = s.values[hoverIdx];
            return (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: v == null ? 0.55 : 1, lineHeight: 1.6 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: s.color, display: 'inline-block', flexShrink: 0 }} />
                <span>{s.label}:</span>
                <span style={{ fontWeight: 600, marginLeft: 'auto', paddingLeft: 10 }}>
                  {v == null ? 'no data' : (s.format ?? defaultFormat)(v, hoverIdx)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
