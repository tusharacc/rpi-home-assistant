export interface TickerConfig {
  symbol: string
  companyName: string
}

// NSE symbols (no exchange suffix — the price-fetch and discovery scripts
// append .NS / "NSE" themselves). Edited by hand and deployed like any
// other code change — see CLAUDE.md, this device has no on-kiosk text input.
//
// A symbol listed in both HOLDINGS and WATCHLIST is treated as a holding
// only (see routes/news.ts investing-tab grouping).
export const HOLDINGS: TickerConfig[] = []

export const WATCHLIST: TickerConfig[] = []
