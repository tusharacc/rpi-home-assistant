# Architect Artifact: investing-tab

## System Design

Two independent pieces of new backend machinery, both reusing existing
infrastructure rather than parallel systems:

1. **Investing news discovery** — a small standalone script
   (`packages/backend/src/scripts/investing-pipeline/index.ts`), *not*
   wired into the existing `news-pipeline/index.ts` run. It reuses the
   `articles` table (same DB, same `insertArticle`) and the existing
   `ArticleReaderModal`/`/api/news/extract` reader path, so a ticker's news
   opens exactly like any other article. It deliberately skips the shared
   `classify.ts`/`rank.ts` stages — see Tech Decisions for why.
2. **Price history fetch** — a second standalone script
   (`packages/backend/src/scripts/investing-pipeline/fetch-prices.ts`,
   invoked from the same `index.ts`) that pulls daily OHLC data per ticker
   from Yahoo's unofficial chart endpoint and stores it in a new
   `price_history` table.

Both run from one systemd service/timer pair (`deskos-investing-pipeline`),
modeled directly on `deskos-news-pipeline.service`/`.timer`.

Frontend: a new `InvestingView.tsx` component alongside `ReadingQueue.tsx`/
`EngineeringRadar.tsx` in `OtherNews/`, added as a third tab
("Investing") in `OtherNewsView.tsx`. It fetches `/api/news/investing`
(grouped by ticker, holdings vs watchlist) and renders each ticker's news
list (via the existing `ArticleCard`) plus a lightweight price-trend chart.

## Components

- `packages/backend/src/news/investing-config.ts` — new. Exports
  `HOLDINGS: TickerConfig[]` and `WATCHLIST: TickerConfig[]`, same
  hand-edited/checked-in pattern as `TAVILY_TOPICS` etc. in
  `packages/backend/src/news/config.ts`.
  ```ts
  export interface TickerConfig {
    symbol: string      // e.g. "TCS" — NSE symbol, no exchange suffix
    companyName: string // e.g. "Tata Consultancy Services" — used as the
                         // Tavily search query and as Article.topic
  }
  export const HOLDINGS: TickerConfig[] = []
  export const WATCHLIST: TickerConfig[] = []
  ```
- `packages/backend/src/scripts/investing-pipeline/discover-news.ts` — new.
  Structurally copies `discover/tavily.ts`'s HTTP-call pattern but iterates
  `[...HOLDINGS, ...WATCHLIST]`, querying Tavily with `companyName + " NSE
  stock news"`, tagging `category: 'investing'`, `topic: companyName`.
- `packages/backend/src/scripts/investing-pipeline/fetch-prices.ts` — new.
  Fetches `https://query1.finance.yahoo.com/v8/finance/chart/{symbol}.NS?range=3mo&interval=1d`
  per ticker, parses OHLC + timestamps, upserts into `price_history`.
- `packages/backend/src/scripts/investing-pipeline/index.ts` — new.
  Orchestrates: discover-news → dedup (reuse `dedupAndMerge` from
  `news-pipeline/dedup.ts` — it's generic over `DiscoveredArticle[]`) →
  insert (skip classify/rank) → fetch-prices → expire stale investing
  articles (reuse `expireStaleArticles`, category-agnostic already).
- `packages/backend/src/news/db.ts` — extend:
  - `CREATE TABLE IF NOT EXISTS price_history (...)` (see Data Models).
  - `getInvestingArticles(): Article[]` — `WHERE category = 'investing' AND
    status IN ('new','shown','saved')`, mirrors `getEngineeringArticles`.
  - `getPriceHistory(symbol: string, since: string): PricePoint[]`.
  - **Modify `getQueue`**: add `AND a.category != 'investing'` to the WHERE
    clause, so investing articles never leak into the balanced/engineering/
    ai-focus Queue tabs. (`getEngineeringArticles` already filters
    `category = 'engineering'` explicitly, so it's unaffected.)
- `packages/backend/src/routes/news.ts` — add:
  - `GET /api/news/investing` → `{ holdings: TickerNews[], watchlist:
    TickerNews[] }`, each `TickerNews = { symbol, companyName, articles:
    Article[], priceHistory: PricePoint[] }`. Assembles from
    `getInvestingArticles()` (grouped client-side by `topic`) and
    `getPriceHistory()`, cross-referenced against `HOLDINGS`/`WATCHLIST`
    config so the split is authoritative from config, not inferred.
- `packages/frontend/src/plugins/news/OtherNews/InvestingView.tsx` — new.
  Same shape as `EngineeringRadar.tsx`: fetches on mount, renders two
  sections (Holdings, Watchlist), each ticker showing its `ArticleCard`
  list and a `PriceTrendChart` sub-component.
- `packages/frontend/src/plugins/news/OtherNews/PriceTrendChart.tsx` — new.
  Minimal inline SVG sparkline/line chart (no new chart library dependency
  — the dataset is small: ~90 daily points max for 3mo range). Toggle or
  two small charts for "1mo" / "3mo" (quarter) views per FR-3.
- `packages/frontend/src/plugins/news/OtherNews/OtherNewsView.tsx` — modify:
  add `'investing'` to the `Tab` union and a third segmented button.
- `packages/frontend/src/plugins/news/OtherNews/types.ts` — extend with
  `PricePoint { date: string; close: number }` and `TickerNews` types
  shared between fetch layer and view.
- `scripts/deskos-investing-pipeline.service` / `.timer` — new, copied from
  `deskos-news-pipeline.service`/`.timer` (see Tech Decisions for timer
  interval).
- `scripts/install-services.sh` — extend to install the new service/timer
  pair (same templating mechanism, no new pattern).

## Data Models

```sql
CREATE TABLE IF NOT EXISTS price_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol       TEXT NOT NULL,
  date         TEXT NOT NULL,   -- YYYY-MM-DD
  close        REAL NOT NULL,
  fetched_at   TEXT NOT NULL,
  UNIQUE(symbol, date)
);
CREATE INDEX IF NOT EXISTS idx_price_history_symbol ON price_history(symbol);
```

`ON CONFLICT(symbol, date) DO UPDATE SET close = excluded.close` on upsert —
a re-fetch of an already-stored trading day just corrects the close price
(handles Yahoo's occasional late-settle adjustments) rather than erroring
or duplicating.

`articles` table: no schema change. `category` gains a new value
`'investing'` (TypeScript `Category` union extended:
`'general' | 'engineering' | 'research' | 'investing'`); `topic` holds the
company name (e.g. `"Tata Consultancy Services"`), which is what
`/api/news/investing` groups by to build each `TickerNews.articles` list.

## API Contracts

`GET /api/news/investing`
```jsonc
{
  "holdings": [
    { "symbol": "TCS", "companyName": "Tata Consultancy Services",
      "articles": [ /* Article[] */ ],
      "priceHistory": [ { "date": "2026-06-22", "close": 3891.2 }, ... ] }
  ],
  "watchlist": [ /* same shape */ ]
}
```
No query params — the split and the ticker universe come entirely from the
checked-in config, not client input. Read-only endpoint; existing
`/api/news/:id/action` (save/ignore/read) and `/api/news/extract` are
reused unchanged for interacting with individual investing articles, since
they're regular `Article` rows.

## Tech Decisions

- **Investing news bypasses `classify.ts`/`rank.ts`.** Read: `classify.ts`
  overwrites `Article.topic` with an LLM-generated tag
  (`packages/backend/src/scripts/news-pipeline/classify.ts:61`), which
  would destroy the company-name topic this feature depends on for
  grouping news under the right ticker. Also, `clickbaitScore`/
  `aiNoiseScore` are tuned for tech/AI content and aren't meaningful signal
  for finance news. Running investing discovery as its own pipeline script
  avoids this collision entirely rather than adding a bypass flag to the
  shared classify step.
- **Reuse `articles` table + `category: 'investing'`, not a new table.**
  Keeps the existing reader modal, paywall detection, and status
  (save/ignore/read) actions working for investing articles with zero new
  code. Cost: `getQueue` needs one added filter clause so investing articles
  don't leak into the general Queue tab (done above).
- **Price data pipeline scheduling**: new `deskos-investing-pipeline.timer`
  with `OnBootSec=10min`, `OnUnitActiveSec=20h`, `Persistent=true` — directly
  matching PO's FR-5. `Persistent=true` is systemd's built-in "missed a run
  because the machine was off — fire immediately on next boot" behavior,
  so no custom marker-file/last-run-timestamp code is needed at all. This
  is a config-only difference from the existing news timer (which uses
  `OnUnitActiveSec=3d`), not new mechanism.
- **Yahoo Finance unofficial endpoint, no API key.** Per PO, accepted risk:
  undocumented, could change shape or start blocking. Mitigated by wrapping
  the fetch in the same try/catch-and-log-and-skip pattern already used by
  every `discover/*.ts` source (e.g. `tavily.ts:58-60`), so one broken
  ticker or a fully-broken endpoint degrades to stale/empty price data
  (NFR-2) rather than failing the whole pipeline run.
- **No new chart library.** `PriceTrendChart` is a small inline SVG
  component — the data volume (max ~65 trading days for 3mo) doesn't
  justify pulling in a charting dependency on a resource-constrained Pi.
- **Same-ticker-in-both-lists edge case** (flagged as non-blocking in PO):
  resolved as **holdings takes precedence** — if a symbol appears in both
  `HOLDINGS` and `WATCHLIST`, `/api/news/investing` includes it only under
  `holdings`. Simple, matches the intuition that owning something
  supersedes "considering" it, and avoids duplicate news-fetch/display.

## Open Questions

- None blocking. One thing to confirm empirically once built: whether
  `query1.finance.yahoo.com` is reachable at all from the Pi's network
  (some ISPs/regions have had intermittent issues with Yahoo Finance
  endpoints) — Developer/Tester should verify with a real `curl` from the
  Pi during implementation, not just from the Mac dev environment.
