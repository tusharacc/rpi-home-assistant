# Tester Artifact: investing-tab

## Test Plan

Test cases only — no execution here (Executor phase runs these). Grouped
by area: sidebar/UI (Group A), backend API/data (Group B), pipeline
behavior (Group C), ops/deployment (Group D). Cases assume the Executor
will configure at least 2-3 real NSE tickers in `HOLDINGS`/`WATCHLIST`
(including one overlapping symbol) before running the pipeline-dependent
cases — the empty-config state is covered separately (TC-01).

## Test Cases

### Group A — Sidebar / UI

**TC-01: Empty config renders correctly**
- Input: `HOLDINGS`/`WATCHLIST` both empty (shipped default).
- Steps: Load DeskOS, click "Investments" in sidebar.
- Expected: Top-level "Investments" item shows the empty state ("No
  holdings or watchlist tickers configured yet.") with the TrendingUp
  icon — not the old "coming later" placeholder text.

**TC-02: Holdings and watchlist visually separated**
- Input: At least 1 ticker in `HOLDINGS`, at least 1 different ticker in
  `WATCHLIST`.
- Steps: Open Investments.
- Expected: Two distinct section headings ("Holdings", "Watchlist"), each
  listing only its own tickers.

**TC-03: Ticker in both HOLDINGS and WATCHLIST**
- Input: Same symbol present in both config lists.
- Steps: Open Investments.
- Expected: Symbol appears once, under Holdings only — not duplicated,
  not under Watchlist.

**TC-04: Article open reuses the shared reader**
- Input: A ticker with at least one discovered article.
- Steps: Click an article's "Open original" (external-link icon) in the
  Investing view.
- Expected: The same `ArticleReaderModal` used by News > Other News opens
  — including its paywall badge and PDF-link interception behavior
  (verified previously for News; this checks the *same component* is
  reached from Investments, not a reimplementation).

**TC-05: Save/ignore/read actions work from Investments**
- Steps: Click Save, then Ignore, on an investing article card.
- Expected: `POST /api/news/:id/action` fires (network tab); "Ignore"
  immediately removes the card from the Investments view (optimistic
  update, matching `EngineeringRadar`'s pattern).

**TC-06: Price trend chart renders for a ticker with history**
- Input: A ticker with ≥2 days of `price_history` rows.
- Steps: Open Investments, view the ticker's chart.
- Expected: SVG sparkline renders; 1M/3M toggle switches the visible
  range; % change label shows and color-codes (green/up vs. red/down).

**TC-07: Price trend chart with <2 data points**
- Input: A ticker with 0 or 1 `price_history` row (e.g. right after first
  pipeline run for a brand-new ticker).
- Expected: "No price data yet" shown instead of a broken/empty chart —
  no crash.

**TC-08: "Other News" tabs unaffected**
- Steps: Open News > Other News.
- Expected: Exactly two tabs (Queue, Radar) — no stray "Investing" tab
  (confirms the mid-implementation revert was clean).

### Group B — Backend API / Data

**TC-09: GET /api/news/investing shape**
- Steps: `curl /api/news/investing` with tickers configured and the
  pipeline having run at least once.
- Expected: `{ holdings: TickerNews[], watchlist: TickerNews[] }`, each
  entry has `symbol`, `companyName`, `articles[]`, `priceHistory[]`
  (`{date, close}`).

**TC-10: Investing articles excluded from main Queue**
- Steps: After the investing pipeline has inserted articles, check
  `GET /api/news?mode=balanced`.
- Expected: No article with `category: 'investing'` appears in the
  response — confirms `getQueue()`'s added filter clause works.

**TC-11: Investing articles don't appear in Engineering Radar**
- Expected: `GET /api/news/radar` never includes `category: 'investing'`
  articles (it already filters `category = 'engineering'` explicitly, so
  this should pass by construction — verify no regression).

**TC-12: 30-day investing article expiry**
- Input: An investing article with `discovered_at` > 30 days ago.
- Steps: Trigger `expireStaleArticles` (runs at the end of every
  investing-pipeline run).
- Expected: Article's `status` becomes `expired` and it drops out of
  `getInvestingArticles()`.

### Group C — Pipeline Behavior

**TC-13: Discovery tags category/topic correctly**
- Steps: Run `investing-pipeline/index.ts` with `TAVILY_API_KEY` set and
  ≥1 configured ticker.
- Expected: Inserted articles have `category = 'investing'` and
  `topic = <exact companyName from config>` — required for
  `/api/news/investing`'s grouping-by-topic to find them.

**TC-14: Missing TAVILY_API_KEY degrades gracefully**
- Steps: Run the pipeline with `TAVILY_API_KEY` unset.
- Expected: Logs a warning and returns 0 discovered articles; pipeline
  continues to the price-fetch stage rather than crashing (matches
  `discover/tavily.ts`'s existing behavior).

**TC-15: One bad ticker doesn't abort the whole run**
- Input: One invalid/delisted symbol alongside valid ones in config.
- Steps: Run the pipeline.
- Expected: Valid tickers still get news + price data; the bad ticker
  logs a warning and is skipped (both in `discover-news.ts` and
  `fetch-prices.ts`'s per-ticker try/catch).

**TC-16: Yahoo endpoint reachability from the Pi**
- Steps: From an SSH session on the actual Raspberry Pi (not the Mac dev
  machine), `curl` the Yahoo chart URL for one configured symbol.
- Expected: Valid JSON response. **This is the architect artifact's
  explicitly flagged open question** — must be verified on real Pi
  network, not assumed from Mac dev results.

**TC-17: Price upsert corrects same-day re-fetch**
- Steps: Run the pipeline twice in the same day (or manually call
  `upsertPricePoint` twice for the same symbol/date with different
  `close` values).
- Expected: `price_history` has one row per (symbol, date); the second
  `close` value wins (`ON CONFLICT ... DO UPDATE`).

### Group D — Ops / Deployment

**TC-18: Timer catches up after Pi was off**
- Steps: On the Pi, stop `deskos-investing-pipeline.timer`, wait past its
  `OnUnitActiveSec=20h` window (or manually manipulate
  `systemctl list-timers` state / just verify via `systemctl show` that
  `Persistent=true` is set), then start the timer/reboot.
- Expected: Pipeline fires promptly on next boot rather than waiting for
  a full 20h from boot — validates the `Persistent=true` mechanism this
  feature depends on instead of custom marker-file logic.

**TC-19: install-services.sh installs and enables the new pair**
- Steps: Run `install-services.sh` on a clean Pi checkout.
- Expected: `deskos-investing-pipeline.service` and `.timer` both appear
  under `/etc/systemd/system/`, `systemctl is-enabled
  deskos-investing-pipeline.timer` reports enabled.

**TC-20: Config change deploys via existing flow**
- Steps: Add a real ticker to `investing-config.ts` locally, run
  `deploy-to-pi.sh` as documented in the README.
- Expected: No new deployment mechanism needed — the config file ships
  like any other code change; **do not** use `--push-local-db` (would
  clobber the Pi's populated `news.db`, per the documented
  `deploy-to-pi.sh` safety warning from the electron-migration workspace).
