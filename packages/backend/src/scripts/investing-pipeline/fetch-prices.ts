import type { TickerConfig } from '../../news/investing-config'
import { fetchWithTimeout } from '../../news/fetch-with-timeout'
import { upsertPricePoint } from '../../news/db'

// Yahoo Finance's unofficial chart endpoint — no API key, but undocumented
// and can change shape or start blocking without notice. A single 3-month
// fetch covers both the "last month" and "last quarter" trend views the PO
// asked for; the frontend slices the stored range rather than the pipeline
// fetching twice. See architect artifact's Tech Decisions for the accepted
// risk here (same class as the news-pipeline's discover/*.ts sources).
const YAHOO_CHART_URL = (symbol: string): string =>
  `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?range=3mo&interval=1d`

interface YahooChartResponse {
  chart?: {
    result?: {
      timestamp?: number[]
      indicators?: {
        quote?: { close?: (number | null)[] }[]
      }
    }[]
    error?: { code?: string; description?: string } | null
  }
}

function isYahooChartResponse(value: unknown): value is YahooChartResponse {
  return typeof value === 'object' && value !== null && 'chart' in value
}

function extractDailyCloses(payload: YahooChartResponse): { date: string; close: number }[] {
  const result = payload.chart?.result?.[0]
  const timestamps = result?.timestamp
  const closes = result?.indicators?.quote?.[0]?.close
  if (!timestamps || !closes || timestamps.length !== closes.length) return []

  const points: { date: string; close: number }[] = []
  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i]
    if (close === null || close === undefined) continue
    const date = new Date(timestamps[i] * 1000).toISOString().slice(0, 10)
    points.push({ date, close })
  }
  return points
}

export async function fetchPriceHistory(tickers: TickerConfig[]): Promise<void> {
  const fetchedAt = new Date().toISOString()

  for (const ticker of tickers) {
    try {
      const res = await fetchWithTimeout(YAHOO_CHART_URL(ticker.symbol))
      if (!res.ok) {
        console.warn(`[investing-pipeline] price fetch failed for ${ticker.symbol}: ${res.status}`)
        continue
      }

      const data: unknown = await res.json()
      if (!isYahooChartResponse(data) || data.chart?.error) {
        console.warn(`[investing-pipeline] unexpected price response shape for ${ticker.symbol}`)
        continue
      }

      const points = extractDailyCloses(data)
      for (const point of points) {
        upsertPricePoint(ticker.symbol, point, fetchedAt)
      }
      console.log(`[investing-pipeline] stored ${points.length} price points for ${ticker.symbol}`)
    } catch (err) {
      console.warn(`[investing-pipeline] price fetch failed for ${ticker.symbol}:`, err)
    }
  }
}
