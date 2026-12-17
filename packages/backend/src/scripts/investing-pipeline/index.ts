import path from 'path'
import { config } from 'dotenv'
import { REPO_ROOT } from '../../paths'
import { expireStaleArticles, insertArticle } from '../../news/db'
import { computeExpiresAt } from '../../news/freshness'
import { HOLDINGS, WATCHLIST } from '../../news/investing-config'
import type { TickerConfig } from '../../news/investing-config'
import { discoverInvestingNews } from './discover-news'
import { fetchPriceHistory } from './fetch-prices'
import { dedupAndMerge } from '../news-pipeline/dedup'
import { tagPaywallStatus } from '../news-pipeline/paywall'

config({ path: path.join(REPO_ROOT, '.env') })

// A ticker in both HOLDINGS and WATCHLIST is treated as a holding only —
// dedup here (not just at display time) avoids querying Tavily/Yahoo twice
// for the same company.
function dedupeTickers(): TickerConfig[] {
  const bySymbol = new Map<string, TickerConfig>()
  for (const ticker of [...WATCHLIST, ...HOLDINGS]) {
    bySymbol.set(ticker.symbol, ticker)
  }
  return [...bySymbol.values()]
}

// No classify.ts/rank.ts here deliberately — classify.ts overwrites
// `topic` with an LLM tag, which would destroy the company-name grouping
// key this feature depends on. A simple freshness-based score is enough
// for a queue that's grouped by ticker rather than globally ranked.
function freshnessQualityScore(publishedAt: string): number {
  const hoursOld = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60)
  return Math.max(0, 1 - hoursOld / (24 * 7))
}

async function run(): Promise<void> {
  const started = Date.now()
  console.log('[investing-pipeline] run started')

  const tickers = dedupeTickers()
  if (tickers.length === 0) {
    console.log('[investing-pipeline] no tickers configured — nothing to do')
    return
  }

  const discovered = await discoverInvestingNews(tickers, process.env.TAVILY_API_KEY)
  console.log(`[investing-pipeline] discovered ${discovered.length} raw articles`)

  const deduped = dedupAndMerge(discovered)
  console.log(`[investing-pipeline] ${deduped.length} new articles after dedup/merge`)

  const paywallTagged = tagPaywallStatus(deduped)

  for (const article of paywallTagged) {
    insertArticle({
      url: article.url,
      urlHash: article.urlHash,
      title: article.title,
      titleHash: article.titleHash,
      source: article.source,
      category: article.category,
      topic: article.topic,
      publishedAt: article.publishedAt,
      discoveredAt: article.discoveredAt,
      qualityScore: freshnessQualityScore(article.publishedAt),
      clickbaitScore: null,
      aiNoiseScore: null,
      paywallStatus: article.paywallStatus,
      isOriginal: false,
      mergedSources: article.mergedSources,
      expiresAt: computeExpiresAt(article.category, article.discoveredAt),
    })
  }
  console.log(`[investing-pipeline] inserted ${paywallTagged.length} articles`)

  await fetchPriceHistory(tickers)

  const expired = expireStaleArticles(new Date())
  console.log(`[investing-pipeline] expired ${expired} articles`)

  console.log(`[investing-pipeline] run finished in ${Date.now() - started}ms`)
}

run().catch((err) => {
  console.error('[investing-pipeline] run failed:', err)
  process.exitCode = 1
})
