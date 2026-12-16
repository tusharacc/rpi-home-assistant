# PO Artifact: investing-tab

## Problem Statement

The user is a buy-and-accumulate investor, not a trader: they buy shares in
companies they believe in and hold, occasionally adding a new company to
watch when something else catches their interest. They have no interest in
tracking total portfolio value or cost basis (explicitly rejected — they
know they won't keep that data current, and it isn't the goal anyway).

What they actually want on their DeskOS dashboard is passive, low-maintenance
visibility into the companies they already care about:
1. News specific to their current holdings, so they don't have to go looking
   for it.
2. A separate watchlist for companies they're evaluating but haven't bought.
3. A sense of how a stock's price has moved over the last month/quarter —
   context, not a live ticker — to spot a trend without actively watching
   the market.

This is scoped as a new tab inside the existing News plugin
(`packages/frontend/src/plugins/news`), reusing its article-fetch/reader
pipeline rather than standing up a parallel system.

## User Stories

- As the user, I want a list of my current holdings and recent news about
  each one, so I can stay informed without searching for it myself.
- As the user, I want a separate watchlist of companies I'm considering, so
  I can compare "things I own" against "things I'm evaluating" without
  mixing them.
- As the user, I want to see how a stock's price has trended over the past
  month or quarter, so I have context on a name without needing a live
  quote or maintaining the data myself.
- As the user, I want to manage my holdings/watchlist by editing a config
  file over SSH, since the kiosk has no keyboard in normal operation and I
  don't need to change this list often.
- As the user, I don't want to worry about whether the Pi was powered off —
  price and news data should catch up automatically the next time it's on,
  without me having to trigger anything.

## Functional Requirements

- **FR-1**: A new "Investing" tab appears inside the News plugin, alongside
  the existing Queue/Radar tabs (`OtherNewsView.tsx`).
- **FR-2**: Two distinct ticker lists exist: `holdings` and `watchlist`.
  Defined in a source-controlled config file (mirroring the existing
  `TAVILY_TOPICS`/`REDDIT_COMMUNITIES`/`GITHUB_TOPICS` pattern in
  `packages/backend/src/news/config.ts`), edited by hand and deployed via
  `deploy-to-pi.sh` like any other code change — no on-kiosk add/edit UI.
- **FR-3**: For each ticker in either list, the tab shows:
  - Recent news items about that company (via the existing discovery/
    extraction/reader pipeline — reuse, not reimplement).
  - A price trend view (line/sparkline is sufficient) covering the last
    month and the last quarter, sourced from NSE/BSE daily OHLC data.
- **FR-4**: Holdings and watchlist are visually/structurally separate
  sections or filters within the tab — never merged into one undifferentiated
  list.
- **FR-5**: A backend pipeline fetches price history per ticker on a
  schedule that tolerates the device being powered off for arbitrary
  stretches: it must run if more than 20 hours have elapsed since its last
  successful run, checked at/near service start — not a fixed wall-clock
  daily time. **Likely implementation**: a systemd timer following
  `deskos-news-pipeline.timer`'s existing pattern
  (`OnBootSec` + `OnUnitActiveSec=20h` + `Persistent=true`) — `Persistent=true`
  already gives "catch up immediately on next boot if the interval was
  missed," which is exactly this requirement, without needing custom
  marker-file logic. Architect to confirm/finalize.
- **FR-6**: Price history data source: Yahoo Finance's unofficial chart
  endpoint (`query1.finance.yahoo.com/v8/finance/chart/{TICKER}.NS`), no API
  key required. Architect to confirm this is workable and to define the
  fallback behavior if the endpoint is unreachable or changes shape (same
  risk class as the existing news-scraping sources, which already handle
  source failures gracefully per-source).
- **FR-7**: No live/real-time quotes, no portfolio valuation (sum of
  holdings × price), no cost-basis or quantity tracking anywhere in this
  feature.

## Non-Functional Requirements

- **NFR-1**: No new text-input UI on the kiosk (no on-screen keyboard
  component exists yet — out of scope per CLAUDE.md).
- **NFR-2**: Pipeline failures (data source unreachable, ticker delisted,
  rate limited) must degrade gracefully — show stale/last-known data or an
  empty state, never crash the tab or the backend.
- **NFR-3**: Consistent with `packages/backend/src/settings-store.ts`
  conventions: any new persisted state (e.g. last-run timestamp, cached
  price history) must validate shape before use and fall back to a safe
  default if missing/corrupt.
- **NFR-4**: New backend routes follow existing conventions: prefixed
  `/api/`, bound to the loopback-only Express server, no new shell-out
  surface unless justified (this feature has no obvious need to shell out
  at all).
- **NFR-5**: The feature must work identically in dev (macOS) and on the Pi,
  per repo-wide convention — no platform-specific code paths.

## Acceptance Criteria

- [ ] "Investing" tab visible in the News plugin, alongside Queue/Radar.
- [ ] Holdings and watchlist tickers are configured via a checked-in config
      file, not a kiosk UI.
- [ ] Each ticker (holding or watchlist) shows recent related news, reusing
      the existing article reader (including PDF-link handling, paywall
      handling, etc. — no regressions to that pipeline).
- [ ] Each ticker shows a month and quarter price trend view.
- [ ] Holdings and watchlist are clearly separated in the UI.
- [ ] Price data pipeline runs automatically on/near startup if the last run
      was more than 20 hours ago; does not require the Pi to be on at any
      fixed time of day.
- [ ] No portfolio value, cost basis, or quantity is computed or displayed
      anywhere.
- [ ] Missing/unreachable price data for a ticker degrades to an empty/stale
      state, not a crash or blank tab.

## Edge Cases

- A ticker in the config file is invalid, delisted, or renamed — must not
  break the pipeline run for other tickers.
- The Pi is powered off for a stretch far longer than 20 hours (e.g. a
  week) — pipeline should just run once on next boot, not attempt to
  "catch up" on every missed 20h window.
- Same ticker appears in both holdings and watchlist by user error — define
  expected behavior (likely: holdings takes precedence, or show in both
  sections; Architect/Developer to decide, not a blocking ambiguity).
- Yahoo's unofficial endpoint changes response shape or starts rate-limiting
  — pipeline should log and skip, not take down the whole news-intelligence
  pipeline if they end up sharing infrastructure.
- Market holiday / weekend gaps in daily OHLC data — trend view should
  handle non-contiguous dates without visual glitches.

## Dependencies

- Existing News plugin article pipeline (`packages/backend/src/news/*`,
  `packages/backend/src/scripts/news-pipeline/*`) — reused, not replaced.
- Existing `OtherNewsView.tsx` tab structure for the new "Investing" tab.
- New: a price-history fetch module (Yahoo Finance unofficial endpoint) and
  its own systemd timer/service pair, modeled on
  `deskos-news-pipeline.timer`/`.service`.
- `deploy-to-pi.sh` / `install-services.sh` for shipping the new config file
  and any new systemd units — no new deployment mechanism needed.
