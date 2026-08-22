import React from 'react';

export function PillGroup<T extends string>({
  options, value, onChange, labels,
}: { options: T[]; value: T; onChange: (v: T) => void; labels?: Partial<Record<T, string>> }) {
  return (
    <div className="pill-group">
      {options.map((opt) => (
        <button
          key={opt}
          className={'pill' + (opt === value ? ' pill--active' : '')}
          onClick={() => onChange(opt)}
        >
          {labels?.[opt] ?? opt}
        </button>
      ))}
    </div>
  );
}

export function StatCard({
  label, value, nominal, accent,
}: { label: string; value: string; nominal?: string; accent?: string }) {
  return (
    <div className="stat-card stat-card--accent" style={accent ? ({ '--accent': accent } as React.CSSProperties) : undefined}>
      <div className="stat-label">{label}</div>
      <div className="stat-value-md tabular-nums">{value}</div>
      {nominal && <div className="stat-nominal tabular-nums">{nominal}</div>}
    </div>
  );
}

export function LegendLine({ color, label, dashed, small }: { color: string; label: string; dashed?: boolean; small?: boolean }) {
  return (
    <span className={'legend-item' + (small ? ' legend-item--sm' : '')}>
      <span
        className={'legend-line' + (dashed ? ' legend-line--dashed' : '')}
        style={{ background: dashed ? `linear-gradient(90deg, ${color} 60%, transparent 60%)` : color }}
      />
      {label}
    </span>
  );
}

export function LegendDot({ color, label, small }: { color: string; label: string; small?: boolean }) {
  return (
    <span className={'legend-item' + (small ? ' legend-item--sm' : '')}>
      <span className="legend-dot" style={{ background: color }} />
      {label}
    </span>
  );
}

export function LegendCircle({ color, label }: { color: string; label: string }) {
  return (
    <span className="legend-item">
      <span className="legend-circle" style={{ background: color }} />
      {label}
    </span>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--c-ink-muted-1)', fontSize: 13 }}>
      <span
        style={{
          width: 14, height: 14, borderRadius: '50%',
          border: '2px solid var(--c-card-border)', borderTopColor: 'var(--c-primary)',
          animation: 'spin 0.8s linear infinite', display: 'inline-block',
        }}
      />
      {label}
      <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
    </div>
  );
}
