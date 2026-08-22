import { useState } from 'react';
import { useData } from '../context/DataContext';
import { Spinner } from './ui';

export function ApiKeyGate() {
  const { status, error, setApiKey, bulk, retry, demoAvailable, useDemoDataInstead } = useData();
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'ready' && bulk) return null;

  const showForm = status === 'no-key' || status === 'verifying';

  return (
    <div className="center-screen">
      <div className="card card--shadow" style={{ maxWidth: 440, width: '100%' }}>
        <div style={{ fontWeight: 800, fontSize: 20, marginBottom: 6 }}>Residential Energy Rates</div>
        <div style={{ fontSize: 13, color: 'var(--c-ink-muted-1)', marginBottom: 24 }}>
          Live data from the U.S. Energy Information Administration (EIA) open data API.
        </div>

        {showForm && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!input.trim()) return;
              setSubmitting(true);
              await setApiKey(input.trim());
              setSubmitting(false);
            }}
          >
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink-muted-1)', display: 'block', marginBottom: 8 }}>
              EIA API key
            </label>
            <input
              type="password"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste your key"
              className="select-input"
              style={{ width: '100%', marginBottom: 12 }}
              autoFocus
            />
            <button
              type="submit"
              disabled={submitting || status === 'verifying' || !input.trim()}
              className="pill pill--active"
              style={{ width: '100%', padding: '10px 16px', opacity: submitting || status === 'verifying' ? 0.7 : 1 }}
            >
              {status === 'verifying' ? 'Checking…' : 'Connect'}
            </button>
            {error && <div style={{ color: 'oklch(52% 0.18 25)', fontSize: 12.5, marginTop: 12 }}>{error}</div>}
            <div style={{ fontSize: 12, color: 'var(--c-ink-muted-2)', marginTop: 16, lineHeight: 1.5 }}>
              Free, instant, no billing — request one at{' '}
              <a href="https://www.eia.gov/opendata/register.php" target="_blank" rel="noreferrer">eia.gov/opendata/register.php</a>.
              Stored only in this browser's local storage; never sent anywhere but api.eia.gov.
            </div>
            {demoAvailable && (
              <button
                type="button"
                onClick={useDemoDataInstead}
                style={{ background: 'none', border: 'none', padding: 0, marginTop: 14, fontSize: 12.5, color: 'var(--c-primary)', cursor: 'pointer', textDecoration: 'underline' }}
              >
                ← Back to the demo dataset (no key needed)
              </button>
            )}
          </form>
        )}

        {status === 'loading' && (
          <div style={{ paddingTop: 4 }}>
            <Spinner label="Pulling live EIA data for all 51 states…" />
          </div>
        )}

        {status === 'error' && (
          <div>
            <div style={{ color: 'oklch(52% 0.18 25)', fontSize: 13, marginBottom: 14 }}>{error}</div>
            <button className="pill pill--active" style={{ width: '100%', padding: '10px 16px' }} onClick={retry}>
              Retry
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
