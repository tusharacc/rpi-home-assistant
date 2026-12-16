# Code Quality Report — investing-tab
Generated: 2026-07-22T03:10:00Z
Mode: reviewer

## Summary

| Agent | Status | Findings |
|---|---|---|
| Simplify | 1 finding | 1 actionable, 0 advisory |
| Secure Coding | PASS | 0 critical, 0 high, 0 medium, 1 low |
| Secret Detection | PASS | 0 secrets found |

Diff reviewed: `e170b5f..HEAD` (13 TS/TSX files, 644 insertions / 21 deletions).

## Simplify Agent Findings

```
SIMPLIFY FINDING
  ID:        SIM-01
  File:      packages/backend/src/scripts/investing-pipeline/discover-news.ts
  Lines:     31–65
  Issue:     Duplicate logic — discoverInvestingNews's Tavily HTTP-call loop
             (fetch, 429/401 abort, !ok continue, JSON parse, results loop)
             is structurally identical to discover/tavily.ts's
             discoverFromTavily, differing only in what's iterated
             (fixed topics vs. per-ticker company names) and the
             category/topic tagged onto each result.
  Current:
    Two near-identical ~25-line Tavily fetch/error-handling blocks in
    discover/tavily.ts and investing-pipeline/discover-news.ts.
  Proposed:
    Extract a shared helper, e.g.
    `searchTavily(query: string, apiKey: string): Promise<TavilyResult[]>`
    in news/tavily-client.ts, handling the fetch + 429/401 abort signal +
    !ok skip + JSON parse. Both discoverFromTavily and
    discoverInvestingNews call it per query and only handle mapping
    results to their own category/topic tagging.
  Notes:     Not done in this round — the architect's decision to keep
             investing discovery fully decoupled from the main
             news-pipeline (see architect artifact's Tech Decisions) was
             about avoiding the classify/rank coupling, not the raw HTTP
             call shape. Extracting the shared HTTP helper is safe and
             doesn't reintroduce that coupling. Left as a follow-up rather
             than blocking this hand-off.
  Status:    ACTIONABLE
```

## Secure Coding Findings

No CRITICAL, HIGH, or MEDIUM violations found.

```
[LOW] SC-08 — Input Validation
File: packages/backend/src/scripts/investing-pipeline/discover-news.ts:47
Description: Tavily's JSON response is cast directly
  (`const data = (await res.json()) as TavilyResponse`) without a runtime
  shape check, before its `url`/`title` fields flow into `insertArticle`.
Current code: `const data = (await res.json()) as TavilyResponse`
Recommended fix: Add a type guard (as done for the Yahoo Finance response
  in fetch-prices.ts's `isYahooChartResponse`) before use.
Context: This exactly matches the pre-existing, already-shipped pattern in
  discover/tavily.ts:46 (same unchecked cast) — not a regression
  introduced by this change, and the fields only ever reach a
  parameterized INSERT and React-escaped rendering, not a raw sink. Filed
  as LOW / non-blocking per existing codebase convention, not a new risk.
```

Everything else checked clean:
- SC-01 (SQL injection): all new `price_history` queries use parameterised
  `?`/named-parameter binding via better-sqlite3 — no string concatenation.
- SC-02 (command injection): no shell-out in this diff.
- SC-03 (XSS): `PriceTrendChart.tsx`'s SVG `d` attribute is a normal React
  prop binding, not `innerHTML`/`dangerouslySetInnerHTML`.
- SC-04 (auth on mutating routes): new `GET /api/news/investing` is
  read-only; consistent with the app's existing no-per-route-auth
  convention (loopback-only bind is the auth boundary app-wide).
- SC-06 (debug/stack-trace leakage): no new error-response handling
  introduced; matches existing sibling routes' (unchanged) behavior.
- SC-07 (dependency pinning): no new dependencies added.
- SC-08 (input validation, Yahoo boundary): `fetch-prices.ts` validates the
  Yahoo response shape via `isYahooChartResponse` before use — safe
  pattern, not flagged.
- SC-09 (unsafe deserialisation): only `JSON.parse` via `res.json()`, no
  `pickle`/unsafe `yaml.load` equivalents.
- SC-10 (path traversal): no user-controlled file paths in this diff.
- SC-12 (`any` at security boundaries): `fetch-prices.ts` types the Yahoo
  response as `unknown` and validates before use — the correct pattern.
  `InvestingView.tsx`'s fetch response is typed `unknown` and validated via
  `isInvestingResponse` before `setData`, mirroring
  `EngineeringRadar.tsx`'s existing pattern exactly.

## Secret Detection Findings

No secrets detected. The repo's secret-detection pre-commit hook (already
installed) ran against every commit in this workspace
(`feat(investing-tab): ...`, `phase(investing-tab): ...`) and reported
"PASSED (0 findings in staged changes)" each time.
