# Reviewer Artifact: investing-tab

## Review Summary

Reviewed the full diff (`e170b5f..HEAD`, 13 TS/TSX files) against the PO and
Architect artifacts, plus the code-quality report
(`investing-tab.code-quality-report.md`).

**Requirements coverage against PO acceptance criteria:**
- [x] "Investments" (top-level) surfaces the feature — see note below on
      placement deviation.
- [x] Holdings/watchlist tickers configured via checked-in config
      (`investing-config.ts`), no kiosk text-input UI added.
- [x] Each ticker's news reuses the existing `ArticleCard`/
      `ArticleReaderModal` (PDF-link handling, paywall handling included,
      since it's the literal same component, not a reimplementation).
- [x] Each ticker shows month/quarter price trend (`PriceTrendChart`,
      1M/3M toggle over a single stored 3-month range).
- [x] Holdings and watchlist visually separated (`InvestingView`'s two
      sections).
- [x] Pipeline scheduling matches FR-5: `deskos-investing-pipeline.timer`
      with `OnUnitActiveSec=20h` + `Persistent=true`.
- [x] No portfolio value / cost basis / quantity anywhere in the diff —
      confirmed by inspection, matches PO's explicit exclusion.
- [x] Missing/unreachable price or news data degrades gracefully — every
      external call (`discover-news.ts`, `fetch-prices.ts`) is wrapped in
      try/catch-and-log-and-skip, per-ticker, matching the existing
      `discover/*.ts` convention. Empty-state UI confirmed live in
      browser (see developer artifact).

**Architecture adherence:**
- Matches the architect artifact on every point *except* UI placement
  (News tab → top-level Investments plugin). This was a deliberate,
  disclosed mid-implementation pivot — the architect and PO phases were
  unaware of the pre-existing `InvestmentsPlugin.tsx` stub. The developer
  artifact documents this clearly, the user was consulted before the
  change, and the API contract / backend design is otherwise unchanged
  from the architect's plan. Approving this as a justified, disclosed
  deviation rather than treating it as scope creep — the alternative
  (leaving a permanently-empty top-level "coming later" stub next to a
  working News sub-tab) would have been a worse outcome for a
  single-user personal appliance.
- `classify.ts`/`rank.ts` bypass, `articles` table reuse with new
  `investing` category, `price_history` table, Yahoo Finance unofficial
  endpoint, `Persistent=true` timer — all implemented exactly as
  specified in the architect artifact.

**Verified independently:**
- `npm run build` clean across backend/frontend/electron (re-ran it here,
  not just trusting the developer artifact's claim).
- `getQueue()`'s new `AND a.category != 'investing'` clause confirmed
  present in `db.ts` — investing articles cannot leak into the regular
  Queue tab.
- Holdings-precedence tie-break confirmed in both
  `investing-pipeline/index.ts` (`dedupeTickers`) and `routes/news.ts`
  (watchlist filtered by `holdingSymbols`) — consistent in both places.

## Issues by Severity

### High
None.

### Medium
None.

### Low
- SC-08 (unchecked Tavily response cast) — filed as **BUG-005**, matches
  pre-existing codebase convention, not a regression.
- SIM-01 (Tavily fetch/error-handling duplicated between
  `discover/tavily.ts` and `discover-news.ts`) — recorded in the
  code-quality report as an ACTIONABLE follow-up, not filed as a bug per
  the hand-off skill's rule (Simplify findings become developer tasks in
  the report, not bug entries).

## Approval Status

**APPROVED.** No High/Medium issues. Both Low items are non-blocking
(one filed as BUG-005, the other a recorded follow-up). Advancing to
Tester.
