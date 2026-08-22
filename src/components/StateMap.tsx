import { useEffect, useMemo, useState } from 'react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
// (types come from @types/topojson-specification, pulled in transitively by @types/topojson-client)
import { FIPS_TO_USPS, STATE_NAMES } from '../lib/states';

let topoPromise: Promise<Topology> | null = null;
function loadTopo(): Promise<Topology> {
  topoPromise ??= fetch('https://unpkg.com/us-atlas@3/states-10m.json').then((r) => r.json());
  return topoPromise;
}

function interpolateOklch(from: string, to: string, t: number): string {
  return `color-mix(in oklch, ${from}, ${to} ${Math.round(t * 100)}%)`;
}

export interface StateMapProps {
  data: Record<string, number>;
  colorFrom: string;
  colorTo: string;
  highlightCode?: string;
  highlightColor?: string;
  interactive?: boolean;
  onSelect?: (code: string) => void;
  width?: number;
  height?: number;
  valueFormat?: (v: number) => string;
  /** Per-state "as of" date label shown in the hover tooltip (e.g. the snapshot year), since map data is a snapshot in time. */
  dateFormat?: (code: string) => string | undefined;
}

export function StateMap({
  data, colorFrom, colorTo, highlightCode, highlightColor = 'var(--c-primary-ring)',
  interactive = false, onSelect, width = 900, height = 460, valueFormat, dateFormat,
}: StateMapProps) {
  const [topo, setTopo] = useState<Topology | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => { loadTopo().then(setTopo); }, []);

  const features = useMemo(() => {
    if (!topo) return null;
    const fc = feature(topo, topo.objects.states as GeometryCollection);
    const projection = geoAlbersUsa().fitSize([width, height], fc as any);
    const path = geoPath(projection);
    return (fc as any).features.map((f: any) => ({
      fips: String(f.id).padStart(2, '0'),
      d: path(f) || '',
    }));
  }, [topo, width, height]);

  if (!topo || !features) {
    return (
      <div style={{ width: '100%', height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-ink-muted-3)', fontSize: 13 }}>
        Loading map…
      </div>
    );
  }

  const values = Object.values(data).filter((v) => typeof v === 'number');
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {features.map(({ fips, d }: { fips: string; d: string }) => {
          const usps = FIPS_TO_USPS[fips];
          const val = usps ? data[usps] : undefined;
          const t = typeof val === 'number' && max !== min ? Math.min(1, Math.max(0, (val - min) / (max - min))) : typeof val === 'number' ? 1 : null;
          const fill = t == null ? 'oklch(92% 0.006 95)' : interpolateOklch(colorFrom, colorTo, t);
          const isHighlight = usps && usps === highlightCode;
          return (
            <path
              key={fips}
              d={d}
              fill={fill}
              stroke={isHighlight ? highlightColor : '#ffffff'}
              strokeWidth={isHighlight ? 2.5 : 0.75}
              style={{ cursor: interactive ? 'pointer' : 'default', transition: 'stroke-width 0.1s' }}
              onClick={() => { if (interactive && usps && onSelect) onSelect(usps); }}
              onMouseEnter={() => { if (usps) setHover(usps); }}
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
      </svg>
      {hover && (
        <div
          style={{
            position: 'absolute', top: 8, left: 8, background: '#1c1c22', color: '#fff', fontSize: 12,
            padding: '6px 12px', borderRadius: 10, pointerEvents: 'none', fontFamily: 'Inter, sans-serif',
            boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
          }}
        >
          <div style={{ fontWeight: 700 }}>{STATE_NAMES[hover] || hover}</div>
          <div>
            {typeof data[hover] === 'number' ? (valueFormat ? valueFormat(data[hover]) : String(data[hover])) : 'no data'}
            {dateFormat?.(hover) ? <span style={{ color: 'rgba(255,255,255,0.65)' }}> · {dateFormat(hover)}</span> : null}
          </div>
        </div>
      )}
    </div>
  );
}
