import { useData } from '../context/DataContext';

function formatGeneratedAt(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function TopNav() {
  const { logOutKey, dataSource, demoGeneratedAt, useOwnKeyInstead } = useData();
  return (
    <div className="top-nav">
      <div className="top-nav-brand">
        <span className="top-nav-title">Residential Energy Rates</span>
        <span className="top-nav-sub">Live from EIA</span>
      </div>
      <nav className="top-nav-links">
        <a href="#sec-map">Map</a>
        <a href="#sec-price">Price &amp; load</a>
        <a href="#sec-usage">Customers &amp; usage</a>
        <a href="#sec-gen">Generation</a>
        <a href="#sec-compare">Compare</a>
        <a href="#sec-gas">Gas &amp; bill</a>
        <a href="#sec-methodology">Methodology</a>
        {dataSource === 'demo' ? (
          <button
            className="top-nav-key-btn"
            onClick={useOwnKeyInstead}
            title={demoGeneratedAt ? `Demo dataset refreshed ${formatGeneratedAt(demoGeneratedAt)}` : undefined}
          >
            Demo data · use your own key
          </button>
        ) : (
          <button className="top-nav-key-btn" onClick={logOutKey} title="Remove the stored EIA API key">
            Change API key
          </button>
        )}
      </nav>
    </div>
  );
}
