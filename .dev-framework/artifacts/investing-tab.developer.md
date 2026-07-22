# Developer Artifact: investing-tab

## Implementation Plan

Followed the architect artifact's plan (separate investing-pipeline script,
reused `articles` table with a new `investing` category, new
`price_history` table, systemd timer with `Persistent=true` +
`OnUnitActiveSec=20h`), with one deviation from the original plan — see
Decisions Made.

## Files Changed

**Backend:**
- `packages/backend/src/news/types.ts` — added `'investing'` to `Category`;
  added `PricePoint` interface.
- `packages/backend/src/news/investing-config.ts` — new. `TickerConfig`,
  `HOLDINGS`, `WATCHLIST` (both empty, user fills in via config edit).
- `packages/backend/src/news/freshness.ts` — added `investing: 30d` to
  `WINDOW_MS` (required once `Category` gained a 4th member — `Record<Category,
  number>` needs all keys).
- `packages/backend/src/news/db.ts` — added `price_history` table;
  `getInvestingArticles()`; `getQueue()` now excludes `category = 'investing'`;
  `upsertPricePoint()`; `getPriceHistory()`.
- `packages/backend/src/scripts/investing-pipeline/discover-news.ts` — new.
  Tavily search per company, tags `category: 'investing'`,
  `topic: companyName`.
- `packages/backend/src/scripts/investing-pipeline/fetch-prices.ts` — new.
  Yahoo Finance unofficial chart endpoint, typed response validation
  (`isYahooChartResponse`), per-ticker try/catch so one bad symbol doesn't
  abort the run.
- `packages/backend/src/scripts/investing-pipeline/index.ts` — new
  orchestrator. Reuses `dedupAndMerge` and `tagPaywallStatus` from the main
  news-pipeline; does **not** call `classify.ts`/`rank.ts` (see architect
  artifact's Tech Decisions — would overwrite the `topic` grouping key).
  Dedupes HOLDINGS/WATCHLIST by symbol (holdings wins) before discovery so a
  ticker in both lists isn't queried twice.
- `packages/backend/src/routes/news.ts` — added `GET /api/news/investing`,
  grouping articles by `topic` and attaching `priceHistory` per ticker;
  watchlist entries whose symbol is already a holding are excluded from the
  watchlist array (holdings precedence, per architect decision).

**Frontend:**
- `packages/frontend/src/plugins/news/OtherNews/types.ts` — added
  `'investing'` to `Category`; added `PricePoint`, `TickerNews`,
  `InvestingResponse` types (shared with the investments plugin).
- `packages/frontend/src/plugins/investments/InvestingView.tsx` — new.
  Fetches `/api/news/investing`, renders Holdings/Watchlist sections, reuses
  `ArticleCard` and `postArticleAction` from `news/OtherNews`.
- `packages/frontend/src/plugins/investments/PriceTrendChart.tsx` — new.
  Inline SVG sparkline, 1M/3M toggle, no chart library dependency.
- `packages/frontend/src/plugins/investments/InvestmentsView.tsx` — new.
  Container that owns `ArticleReaderModal` state, mirroring
  `OtherNewsView.tsx`'s pattern, so opening an investing article reuses the
  exact same reader (including its PDF-link and paywall handling).
- `packages/frontend/src/plugins/investments/InvestmentsPlugin.tsx` —
  modified. Replaced the "Investment dashboard — coming later" placeholder
  render with `<InvestmentsView />`.

**Ops:**
- `scripts/deskos-investing-pipeline.service` — new, modeled on
  `deskos-news-pipeline.service`.
- `scripts/deskos-investing-pipeline.timer` — new. `OnBootSec=10min`,
  `OnUnitActiveSec=20h`, `Persistent=true`.
- `scripts/install-services.sh` — installs and enables the new
  service/timer pair alongside the existing news pipeline's.

## Code Summary

Two independent additions reusing existing machinery wherever possible:
1. A backend `investing-pipeline` (news discovery + price history) that
   writes into the existing `articles` table (new category) and a new
   `price_history` table, exposed via one new read-only route,
   `GET /api/news/investing`.
2. A frontend view rendered from the **top-level `investments` plugin**
   (see Decisions Made for why, not the News plugin as originally planned),
   reusing the News plugin's `ArticleCard`, `ArticleReaderModal`, and
   `postArticleAction` rather than duplicating them.

No new dependencies. No new auth surface (route is read-only, app already
loopback-bound). No `any` at the Yahoo response boundary — validated via
`isYahooChartResponse` before use.

## Decisions Made

- **Deviated from the architect artifact's UI placement.** The architect
  plan (and the PO decision behind it) called for a new tab inside the
  existing News plugin. While implementing, discovered
  `packages/frontend/src/plugins/investments/InvestmentsPlugin.tsx` — a
  top-level sidebar entry ("Investments — Portfolio & Markets") registered
  since the app's original shell scaffold commit, rendering only a "coming
  later" placeholder. Neither the PO nor Architect phase knew this existed.
  Flagged it to the user mid-implementation; they chose to repurpose the
  existing top-level slot instead of leaving it as a permanently-empty stub
  next to a working News sub-tab (consistent with this session's earlier
  removal of the similarly-orphaned `RpiDesktopPlugin` stub). Net effect:
  `OtherNewsView.tsx` was left unchanged (2 tabs, as before); the investing
  UI lives at the top level via `InvestmentsPlugin`/`InvestmentsView`
  instead. Backend API contract (`/api/news/investing`) is unaffected by
  this — the pivot was UI-placement only.
- Moved `InvestingView.tsx`/`PriceTrendChart.tsx` into
  `plugins/investments/` (not `plugins/news/OtherNews/`) to match the new
  placement, while still importing `ArticleCard`/`api`/`ArticleReaderModal`
  from `news/OtherNews` rather than duplicating them — reuse of the article
  machinery was the architect's intent regardless of which plugin renders
  the view.
- Verified live in the browser (existing dev session on :3000/:3001, tsx
  watch mode): `/api/news/investing` returns `{"holdings":[],"watchlist":[]}`
  with an empty config (expected, since `HOLDINGS`/`WATCHLIST` ship empty
  for the user to fill in); the Investments sidebar item renders the real
  empty state ("No holdings or watchlist tickers configured yet.") instead
  of the old placeholder; "Other News" still shows exactly its original two
  tabs post-revert. No console errors observed.
- Did not test discovery/price-fetch against live Tavily/Yahoo — no
  `TAVILY_API_KEY` in this dev environment and `HOLDINGS`/`WATCHLIST` are
  empty by design until the user configures real tickers. Flagged for
  Tester/Executor to verify once the user adds real tickers and deploys,
  including the architect's open question about Yahoo's endpoint being
  reachable from the Pi's actual network.
