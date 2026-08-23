# Where each metric comes from (EIA API v2)

Every number below traces back to `api.eia.gov/v2` (see `src/lib/eiaData.ts`
for the fetch/shape logic) — there's no synthetic or illustrative data left
anywhere in the app. That's true whether you're looking at the published demo
(a static dataset pre-fetched from these same routes at build time — see the
main `README.md`'s "Two ways this app gets its data") or live mode, where the
app calls these routes directly from your browser with your own key and
caches the results in `localStorage` for 24h.

## Metrics the handoff README flagged as "illustrative placeholder"

| # | Placeholder (per README) | Now sourced from | Notes |
|---|---|---|---|
| 1 | Total load/demand over time (section 2) | `electricity/retail-sales`, `sales` column, `sectorid` = active toggle | Real per-year series 2001–latest, all 51 states + DC + US. The route already had this; the packaged snapshot just hadn't extracted it. |
| 2 | Customers & usage/customer over time (section 3) | `electricity/retail-sales`, `customers` column; usage = `sales/customers` | Real, but EIA only reports it consistently from **2016 on** (a stray isolated point exists around 2008–09, which we intentionally skip — see `trimToRealRange` in `deriveView.ts`). Chart and caption reflect the real 2016– range rather than faking 2001–2015. |
| 3 | Generation capacity added (GW) / total capacity over time (sections 2–3) | `electricity/state-electricity-profiles/capability`, `capability` column, `producertypeid=TOT`, `energysourceid=ALL` | Real net summer capacity (MW), 2001–2024, all states + US. Replaces the old fixed 50 GW placeholder baseline entirely. |
| 4 | Generation mix historical trend (section 4) | Same `capability` route, broken out by `energysourceid` (NG, COL, NUC, HYC, WND, SOL, GEO, OBM, WOO) | Real per-year capacity mix, not a single-year snapshot stretched backward. We used *capacity* mix (matches the chart's literal title, "Capacity mix over time") rather than the generation-mix route, since EIA-860 capability data goes back to 2001 with a full technology breakdown. |
| 5 | Wind/solar/hydro/other split (section 4) | Same `capability` route — `WND`, `SOL` (=`SOLPV`+`SOLTH`), `HYC`, and `GEO`+`OBM`+`WOO` folded into "other renewable" | Real per-technology shares, replacing the arbitrary fixed 42/28/22/8 split. Verified the sub-categories sum exactly to their parent totals (e.g. CA 2024: `NG` = `NGCC`+`NGGT`+`NGIC`+`NGST`+`NGOTH` to the decimal). |
| 6 | Section 5 renewable-share & usage-per-customer trend lines (A/B/US) | Same live series as items 2 and 5, applied per state | No separate handling needed — comparison charts just reuse the same real per-state fetchers. |

All six placeholders are gone. Every chart in the app is live EIA data; the
"illustrative" italic captions from the prototype have been removed except
where a genuine EIA data-availability limit remains (customer counts pre-2016).

## Other sourcing notes

- **Residential price** (elec & gas), **combined bill**: `electricity/retail-sales`
  (`price`, `revenue`, `customers`) and `natural-gas/pri/sum` + `natural-gas/cons/sum`
  + `natural-gas/cons/num` (processes `PRS`, `VRS`, `VN3`). Combined-bill year is
  chosen dynamically per state (`billYearByState`) as the most recent year with
  complete data on both sides, rather than a hardcoded "2024".
- **Map "renewable share" toggle**: `electricity/electric-power-operational-data`,
  `generation` column, `fueltypeid` = `NG`/`COW`/`NUC`/`AOR`/`HYC`, latest available
  year — this is generation-based (as in the original data package), distinct from
  the capacity-based mix used in section 4. **Fixed:** EIA's `AOR` ("all renewables")
  code structurally excludes conventional hydro, so the renewable share is
  `(AOR + HYC) ÷ ALL`, not `AOR ÷ ALL` — the original formula understated hydro-heavy
  states badly (Washington showed ~10% instead of ~70%+).
- **National gas price** (`US` line in section 6): the original `energy-data.js`
  snapshot had this hardcoded to `null` for all 25 years. It's now real, pulled the
  same way as every state (`natural-gas/pri/sum`, `duoarea=NUS`).
- **Sector toggle** (sections 2–3): the prototype's toggle was cosmetic only
  ("no data change wired yet"). It's now fully live — `retail-sales` is fetched
  for all four `sectorid` values (`ALL`/`RES`/`COM`/`IND`) up front, so switching
  sectors re-renders with real numbers, no additional network round-trip.
- **Trailing-year gas-price gaps**: 7 states lacked a 2025 gas price at collection
  time per the original README. Same behavior here, computed live: if a state's
  final year is null, we forward-fill it from the prior year (`gasPriceForwardFilled`
  in `eiaData.ts`) so the line doesn't show a false drop — this is a data-freshness
  artifact of EIA's publication lag, not a data quality issue.

## Routes used

- `electricity/retail-sales`
- `electricity/electric-power-operational-data`
- `electricity/state-electricity-profiles/capability`
- `natural-gas/pri/sum` (process `PRS`)
- `natural-gas/cons/sum` (process `VRS`)
- `natural-gas/cons/num` (process `VN3`)
