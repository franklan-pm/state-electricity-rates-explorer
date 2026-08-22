import { useMemo, useRef, useState } from 'react';
import { scaleY } from '../../lib/chartMath';

export interface StackBand {
  key: string;
  label: string;
  color: string;
  values: number[]; // same length as `years`, bottom-to-top stack order
}

interface Props {
  years: number[];
  bands: StackBand[];
  width?: number;
  height?: number;
  padTop?: number;
  padBottom?: number;
  padLeft?: number;
  padRight?: number;
  format?: (v: number) => string; // formats one band's raw value
  unitLabel?: string; // e.g. "MW" — shown after totals
}

export function InteractiveStackedArea({
  years, bands, width = 480, height = 200, padTop = 10, padBottom = 10, padLeft = 0, padRight = 0,
  format = (v) => v.toFixed(0), unitLabel = '',
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const n = years.length;
  const usableW = width - padLeft - padRight;

  const totals = useMemo(() => {
    const t: number[] = [];
    for (let i = 0; i < n; i++) t.push(bands.reduce((a, b) => a + (b.values[i] || 0), 0));
    return t;
  }, [bands, n]);
  const max = Math.max(...totals, 1);

  const xFor = (i: number) => padLeft + (usableW * i) / Math.max(n - 1, 1);

  const paths = useMemo(() => {
    let cum = new Array(n).fill(0);
    const out: string[] = [];
    for (const band of bands) {
      const top = band.values.map((v, i) => cum[i] + (v || 0));
      let d = '';
      top.forEach((v, i) => { d += (i === 0 ? 'M' : 'L') + xFor(i).toFixed(1) + ',' + scaleY(v, 0, max, height, padTop, padBottom).toFixed(1) + ' '; });
      for (let i = n - 1; i >= 0; i--) d += 'L' + xFor(i).toFixed(1) + ',' + scaleY(cum[i], 0, max, height, padTop, padBottom).toFixed(1) + ' ';
      d += 'Z';
      out.push(d);
      cum = top;
    }
    return out;
  }, [bands, n, usableW, padLeft, height, padTop, padBottom, max]);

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
  const tooltipAlign: 'left' | 'right' = hoverPct != null && hoverPct > 55 ? 'right' : 'left';

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {bands.map((b, bi) => <path key={b.key} d={paths[bi]} fill={b.color} />)}
        {hoverX != null && (
          <line x1={hoverX} y1={padTop} x2={hoverX} y2={height - padBottom} stroke="rgba(255,255,255,0.6)" strokeWidth={1} strokeDasharray="3 3" />
        )}
        <rect x={padLeft} y={0} width={Math.max(usableW, 1)} height={height} fill="transparent" onMouseMove={handleMove} onMouseLeave={() => setHoverIdx(null)} />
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
          {[...bands].reverse().map((b) => {
            const v = b.values[hoverIdx];
            const pct = totals[hoverIdx] ? (v / totals[hoverIdx]) * 100 : 0;
            return (
              <div key={b.key} style={{ display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.6 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: b.color, display: 'inline-block', flexShrink: 0 }} />
                <span>{b.label}:</span>
                <span style={{ fontWeight: 600, marginLeft: 'auto', paddingLeft: 10 }}>
                  {format(v)}{unitLabel ? ' ' + unitLabel : ''} ({pct.toFixed(0)}%)
                </span>
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 4, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.2)' }}>
            <span>Total</span>
            <span style={{ fontWeight: 600 }}>{format(totals[hoverIdx])}{unitLabel ? ' ' + unitLabel : ''}</span>
          </div>
        </div>
      )}
    </div>
  );
}
