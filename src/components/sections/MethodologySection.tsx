import { useData } from '../../context/DataContext';

interface MetricDoc {
  title: string;
  source: string;
  calculation: string;
  caveats?: string;
}

function MetricCard({ doc }: { doc: MetricDoc }) {
  return (
    <div className="card card--sm" style={{ padding: '22px 24px' }}>
      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>{doc.title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div className="methodology-label">Source</div>
          <div className="methodology-body">{doc.source}</div>
        </div>
        <div>
          <div className="methodology-label">Calculation</div>
          <div className="methodology-body">{doc.calculation}</div>
        </div>
        {doc.caveats && (
          <div>
            <div className="methodology-label">Caveats</div>
            <div className="methodology-body">{doc.caveats}</div>
          </div>
        )}
      </div>
    </div>
  );
}

export function MethodologySection() {
  const { bulk, capability, dataSource, demoGeneratedAt } = useData();
  const yearFirst = bulk?.years[0] ?? 2001;
  const yearLast = bulk?.years[bulk.years.length - 1] ?? 2025;
  const capYears = capability['US']?.years;
  const capFirst = capYears?.[0] ?? 2001;
  const capLast = capYears?.[capYears.length - 1] ?? 2024;

  const docs: MetricDoc[] = [
    {
      title: 'Residential electricity price & total load',
      source:
        'EIA electricity/retail-sales — data columns price (¢/kWh), sales (million kWh), and revenue ($M), filtered by stateid and the active sector toggle (sectorid: ALL / RES / COM / IND).',
      calculation:
        `Plotted directly per year, ${yearFirst}–${yearLast}, no transformation. "Total load" is total electricity sold in that sector/state per year (not instantaneous peak demand). On the price-vs-load chart, each line is scaled to its own min/max range rather than a shared axis, so both shapes are comparable at a glance even though their units differ.`,
      caveats:
        'EIA revises preliminary-year figures as later data comes in; the most recent 1–2 years shown may shift slightly on a future refresh. Stat-card "change since first year" and "last 5 years, annualized" figures use simple % change and CAGR — (last÷first)^(1/n)−1 — over the trailing real data points.',
    },
    {
      title: 'Customers & usage per customer',
      source: 'EIA electricity/retail-sales — customers (count) and sales, same sectorid/stateid facets as above.',
      calculation:
        'Usage per customer = sales (kWh) ÷ customers, computed per year. Both series are indexed to 100 at the first year with real data so they plot on a comparable scale.',
      caveats:
        "EIA only reports customer counts consistently from 2016 onward. A stray isolated data point exists around 2008–09 in some states' history; it's intentionally excluded so the chart shows one continuous real range (2016–present) instead of two disconnected fragments.",
    },
    {
      title: 'Generation capacity — total, mix, and renewable share',
      source: `EIA state-electricity-profiles/capability (Form EIA-860), net summer capacity in MW, ${capFirst}–${capLast}, broken out by energysourceid.`,
      calculation:
        'Total capacity = energysourceid=ALL. The capacity-mix chart stacks seven real per-technology bands: Gas (NG), Coal (COL), Nuclear (NUC), Wind (WND), Solar (SOL, = photovoltaic + thermal), Hydro (HYC), and "other renewable" (geothermal + biomass + wood/waste). Renewable share of capacity = (wind + solar + hydro + geothermal + other renewable) ÷ total capacity × 100.',
      caveats:
        'A handful of small non-renewable categories (petroleum, other gas, battery storage, pumped hydro) are deliberately left out of the seven stacked bands, so the stack can sit slightly below the state\'s true total — the same convention the original data package used. This is capacity ("what the grid could produce"), not actual generation output, so it can diverge from real-time renewable generation share.',
    },
    {
      title: 'Map — "Renewable share" toggle',
      source: 'EIA electricity/electric-power-operational-data (Form EIA-923), generation in thousand MWh, fueltypeid = NG / COW (coal) / NUC / AOR (all renewables) / HYC (conventional hydro), sectorid = 99 (all sectors).',
      calculation: 'Renewable share = (AOR + HYC) generation ÷ ALL generation × 100, using the most recent year each state has published (shown in the hover tooltip).',
      caveats:
        `EIA's AOR ("all renewables") fuel-type code structurally excludes conventional hydro, so HYC is added back in explicitly — otherwise a hydro-heavy state like Washington would show ~10% instead of its real ~70%+ generation-based renewable share. This is still a generation-based share (electricity actually produced), a deliberately different metric from the capacity-based renewable share in the Generation section, which can read differently for the same state even with a consistent definition of "renewable." Both are real EIA data; they answer different questions.`,
    },
    {
      title: 'Natural gas price',
      source: 'EIA natural-gas/pri/sum, process PRS ("price delivered to residential consumers"), in $ per thousand cubic feet ($/Mcf).',
      calculation: `Plotted directly per year, ${yearFirst}–${yearLast}. Indexed to 100 (alongside electricity price) in the Gas & bill section to compare growth rates on one scale.`,
      caveats:
        "If a state's latest year isn't published yet, its final point is forward-filled from the prior year rather than showing a false drop — flagged internally per state, matching how the original data package handled the same gap.",
    },
    {
      title: 'Combined monthly bill',
      source:
        'Stitched from four EIA series that don\'t share a native join: electricity revenue & customers (retail-sales, sectorid=RES), gas consumption (natural-gas/cons/sum, process VRS, MMcf), gas customers (natural-gas/cons/num, process VN3), and gas price (natural-gas/pri/sum, process PRS).',
      calculation:
        'Electricity $/mo = revenue($) ÷ customers ÷ 12. Gas $/mo = (consumption in MMcf × 1000 × price $/Mcf) ÷ customers ÷ 12. Combined = electricity + gas. The "pinned year" shown in the footnote is computed per state (and for the US average) as the most recent year with a non-null value across all four inputs — not a hardcoded year.',
      caveats:
        "This is a state average across all residential customers, not a typical single household's bill. States with fewer gas-heated homes will show a higher average gas bill concentrated among the smaller pool of homes that actually have gas service.",
    },
    {
      title: 'State comparison (Compare section)',
      source: 'Same series as above — price & load, renewable share of capacity, and usage per customer — computed independently for State A, State B, and the US average.',
      calculation:
        'Each comparison chart aligns all three series onto one shared year axis before drawing. Capacity data and real customer-count ranges can start in different years per state, so mismatched native ranges are reindexed onto their common span rather than assumed to line up.',
    },
  ];

  return (
    <section id="sec-methodology" className="section" style={{ paddingBottom: 96 }}>
      <p className="section-intro" style={{ maxWidth: 720 }}>
        How every number on this page is calculated: the EIA dataset behind it, any transformation applied, and what to watch out for.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }} className="methodology-grid">
        {docs.map((doc) => <MetricCard key={doc.title} doc={doc} />)}
      </div>
      <p className="caption" style={{ marginTop: 20 }}>
        {dataSource === 'demo'
          ? <>You're viewing the demo dataset — every figure above still traces to a real EIA API call, pre-fetched at build time{demoGeneratedAt ? ` (${new Date(demoGeneratedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })})` : ''} so no API key is exposed to visitors. Switch to "use your own key" in the top nav to fetch these same routes live from your browser instead.</>
          : <>All figures are being fetched live from <code>api.eia.gov/v2</code> in your browser right now, using your own API key.</>}
        {' '}See the routes named above for the exact EIA API queries.
      </p>
    </section>
  );
}
