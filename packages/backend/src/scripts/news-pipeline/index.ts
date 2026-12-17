import './load-env'
import { RELEVANCE_MIN } from '../../news/config'
import { passesGate } from '../../news/relevance'
import { insertArticle, upsertRadarItem } from '../../news/db'
import { computeExpiresAt, radarExpiresAt } from '../../news/freshness'
import { discoverFromTavily } from './discover/tavily'
import { discoverFromRss } from './discover/rss'
import { discoverFromArxiv } from './discover/arxiv'
import { discoverFromHuggingFacePapers } from './discover/huggingface-papers'
import { discoverFromHackerNews } from './discover/hackernews'
import { discoverFromReddit } from './discover/reddit'
import { discoverFromGitHub } from './discover/github'
import { dedupAndMerge } from './dedup'
import { tagPaywallStatus, type PaywallTagged } from './paywall'
import { classifyArticles, type Classified } from './classify'
import { rankArticles } from './rank'
import { expireStale } from './expire'

const BATCH_SIZE = 10

async function run(): Promise<void> {
  const started = Date.now()
  console.log('[news-pipeline] run started')

  const discovered = (
    await Promise.all([
      discoverFromTavily(process.env.TAVILY_API_KEY),
      discoverFromRss(),
      discoverFromArxiv(),
      discoverFromHuggingFacePapers(),
      discoverFromHackerNews(),
      discoverFromReddit(),
    ])
  ).flat()
  console.log(`[news-pipeline] discovered ${discovered.length} raw articles`)

  const deduped = dedupAndMerge(discovered)
  console.log(`[news-pipeline] ${deduped.length} new articles after dedup/merge`)

  const paywallTagged = tagPaywallStatus(deduped)
  await storeArticles(paywallTagged)

  const radarItems = await discoverFromGitHub()
  for (const item of radarItems) {
    const discoveredAt = item.discoveredAt ?? new Date().toISOString()
    upsertRadarItem({ ...item, discoveredAt }, radarExpiresAt(discoveredAt))
  }
  console.log(`[news-pipeline] upserted ${radarItems.length} radar items`)

  const expired = expireStale()
  console.log(
    `[news-pipeline] expired ${expired.articles} articles, ${expired.radarItems} radar items`,
  )

  console.log(`[news-pipeline] run finished in ${Date.now() - started}ms`)
}

export async function storeArticles(articles: PaywallTagged[]): Promise<void> {
  const kept: Classified[] = articles.filter((article) => article.category === 'investing')
  const candidates = articles.filter((article) => article.category !== 'investing')
  let failedBatches = 0
  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const result = await classifyArticles(candidates.slice(i, i + BATCH_SIZE))
    if (!result.ok) {
      failedBatches++
      continue
    }
    kept.push(...result.articles.filter((article) => passesGate(article, RELEVANCE_MIN)))
  }
  console.log(`[news-pipeline] kept ${kept.length}, dropped ${articles.length - kept.length}, failed batches ${failedBatches}`)
  const ranked = rankArticles(kept)

  for (const article of ranked) {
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
      qualityScore: article.qualityScore,
      clickbaitScore: article.clickbaitScore ?? null,
      aiNoiseScore: article.aiNoiseScore ?? null,
      relevanceScore: article.relevanceScore,
      relevanceArea: article.relevanceArea,
      paywallStatus: article.paywallStatus,
      isOriginal: article.isOriginal,
      mergedSources: article.mergedSources,
      expiresAt: computeExpiresAt(article.category, article.discoveredAt),
    })
  }
  console.log(`[news-pipeline] inserted ${ranked.length} articles`)
}

if (require.main === module) {
  run().catch((err) => {
    console.error('[news-pipeline] run failed:', err)
    process.exitCode = 1
  })
}
