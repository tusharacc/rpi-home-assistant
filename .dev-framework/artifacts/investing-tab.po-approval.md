# Investing tab PO approval

Approved for merge on 2026-12-15. The developer requested a fix for the
Executor's topic attribution finding before release. Each query now includes
the quoted company name and NSE symbol. A title or URL must mention the
normalized company name or whole symbol before discovery assigns the
company topic. BUG-005 is fixed through shared Tavily response validation.

The backend type check, workspace build and stubbed Tavily checks passed.
An isolated database verified investing endpoint grouping, visibility and
holdings precedence. With temporary tickers and no Tavily key, the pipeline
warned, discovered zero articles and fetched prices from a Yahoo stub.

## Developer follow-up

Run these cases over SSH on the physical Raspberry Pi. They remain deferred.

- TC-16 checks Yahoo reachability.
- TC-18 checks timer catch-up after shutdown.
- TC-19 checks service and timer installation with substituted paths and user.
- TC-20 deploys a ticker configuration change and checks that news.db survives.
- TC-12 verifies 30-day article expiry.
- TC-14 verifies the missing-key warning and continued price fetching.

After the factory records the changes, integrate the approved feature into
main with a merge commit and push from the developer workstation. Set GitHub's
default branch to main if needed, then run `git remote set-head origin main`
to update the workstation's local remote-tracking reference.
