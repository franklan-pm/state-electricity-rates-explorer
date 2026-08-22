# Residential Energy Rates — live build

React + TypeScript + Vite implementation of the `../Energy Rate Dashboard.dc.html`
design handoff, wired to live data from the [EIA Open Data API v2](https://www.eia.gov/opendata/)
instead of the bundled `energy-data.js` snapshot. See `../README.md` for the
original design spec and `DATA_SOURCES.md` for exactly which EIA route backs
each metric (including every item the handoff flagged as an "illustrative
placeholder").

## Run it

```bash
npm install
npm run dev
```

Open the app and paste a free EIA API key (instant signup, no billing, at
[eia.gov/opendata/register.php](https://www.eia.gov/opendata/register.php)).
The key is stored only in the browser's `localStorage` and sent only to
`api.eia.gov` — there is no backend/proxy.

## How it's built

- **No charting library** — SVG paths are built by hand (`src/lib/chartMath.ts`),
  matching the design brief's restrained, custom chart style pixel-for-pixel.
- **State choropleth**: `d3-geo` + `topojson-client` (npm, not CDN), ported from
  the handoff's `state-map.jsx` to `src/components/StateMap.tsx`.
- **Data layer**: `src/lib/eiaClient.ts` (fetch/pagination/localStorage cache),
  `src/lib/eiaData.ts` (route-shaped fetches → typed `BulkData`), `src/lib/deriveView.ts`
  (per-state derived series: growth rates, indexing, real-range trimming).
- **State management**: `src/context/DataContext.tsx` — one bulk fetch on API-key
  entry (price/sales/customers/revenue for all sectors and states, gas price,
  generation-mix snapshot, combined-bill inputs), plus a lazy per-state fetch for
  the capacity/capability series (only needed for whichever state(s) are on screen).
- **Design tokens**: `src/index.css` — the OKLCH color roles and type scale from
  the design brief, as CSS custom properties.
