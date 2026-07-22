# Workspace: investing-tab

- Type: feature
- Created: 2026-07-22
- Current phase: po
- Status: active
- Branch: feature/investing-tab

## Summary

Add an "Investing" tab to the existing News plugin for a buy-and-accumulate
investor (not a trader). Two ticker lists (holdings, watchlist) managed via
config file, no on-kiosk text input. News reuses the existing article
pipeline. New: monthly/quarterly price-trend view for NSE/BSE equities,
sourced from Yahoo Finance's unofficial chart endpoint, refreshed on
service start if the last run was more than 20 hours ago (device is not
always-on).
