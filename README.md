# Residential Energy Rates

A single-scroll dashboard for exploring U.S. residential electricity and natural
gas rates by state — price, load, customers, generation mix, and a combined
monthly bill — built from a design handoff and wired to live data from the
[EIA Open Data API v2](https://www.eia.gov/opendata/). See `DATA_SOURCES.md`
for exactly which EIA route, column, and formula backs every number on the
page, including every metric the original design handoff had flagged as an
"illustrative placeholder."

## Two ways this app gets its data

**Demo mode** (what you get by default, e.g. on the published GitHub Pages
site): a `public/demo-data.json` file, pre-fetched for all 51 states + DC + the
US average, built by `npm run generate-demo-data` using an API key that stays
server-side (a GitHub Actions secret). No API key ever reaches the browser, and
visitors make zero live calls to EIA — so there's no exposed secret and no
abuse surface, while every chart still reflects genuine, comprehensive EIA
data. A scheduled Action re-generates it weekly so it doesn't go stale.

**Live mode** (bring your own key): click "use your own key" and paste a free
EIA key ([eia.gov/opendata/register.php](https://www.eia.gov/opendata/register.php),
instant, no billing) to switch the app into fetching live from `api.eia.gov`
in your own browser, proving the underlying data layer is genuinely wired up
and not just a static page. The key is stored only in your browser's
`localStorage` and sent only to `api.eia.gov`.

## Run it locally

```bash
npm install
npm run dev
```

Without a generated `demo-data.json`, local dev falls back straight to the
live-mode API-key gate. To exercise demo mode locally too:

```bash
EIA_API_KEY=your_key npm run generate-demo-data   # writes public/demo-data.json
npm run dev
```

## Deploying your own copy to GitHub Pages

1. Update `vite.config.ts`'s `base` path if you rename the repo.
2. Push this repo to GitHub.
3. In the repo's **Settings → Secrets and variables → Actions**, add a secret
   named `EIA_API_KEY` with a free EIA key.
4. In **Settings → Pages**, set Source to **GitHub Actions**.
5. Push to `main` (or run the "Deploy to GitHub Pages" workflow manually from
   the Actions tab) — `.github/workflows/deploy.yml` generates the demo
   dataset, builds, and publishes. It also re-runs weekly on its own to keep
   the demo data current.

## How it's built

- **No charting library** — SVG paths are built by hand (`src/lib/chartMath.ts`,
  `src/components/charts/`), matching the design brief's restrained, custom
  chart style pixel-for-pixel, including hover crosshairs with per-series
  tooltips on every chart.
- **State choropleth**: `d3-geo` + `topojson-client` (npm, not CDN).
- **Data layer**: `src/lib/eiaClient.ts` (fetch/pagination/cache), `src/lib/eiaData.ts`
  (route-shaped fetches → typed `BulkData`, plus the batched all-states capability
  fetch used by the demo-data build script), `src/lib/deriveView.ts` (per-state
  derived series: growth rates, indexing, real-range trimming).
- **State management**: `src/context/DataContext.tsx` — one bulk fetch covering
  price/sales/customers/revenue for all sectors and states, gas price,
  generation-mix snapshot, and combined-bill inputs; a lazy per-state fetch for
  generating-capacity data in live mode (demo mode ships it for every state
  upfront, so there's nothing left to lazy-load).
- **Design tokens**: `src/index.css` — the OKLCH color roles and type scale from
  the design brief, as CSS custom properties.
