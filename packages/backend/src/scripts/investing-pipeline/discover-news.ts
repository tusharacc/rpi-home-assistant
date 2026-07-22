import type { DiscoveredArticle } from '../../news/types'
import type { TickerConfig } from '../../news/investing-config'
import { fetchWithTimeout } from '../../news/fetch-with-timeout'

interface TavilyResult {
  title: string
  url: string
  published_date?: string
}

interface TavilyResponse {
  results: TavilyResult[]
}

// Mirrors discover/tavily.ts's HTTP-call pattern, but queries per company
// (not per fixed topic) and tags category/topic so investing articles can
// be grouped by ticker later — see routes/news.ts's /news/investing handler.
// Deliberately does not flow through classify.ts, which overwrites `topic`
// with an LLM-generated tag and would destroy that grouping key.
export async function discoverInvestingNews(
  tickers: TickerConfig[],
  apiKey: string | undefined,
): Promise<DiscoveredArticle[]> {
  if (!apiKey) {
    console.warn('[investing-pipeline] TAVILY_API_KEY not set — skipping news discovery')
    return []
  }

  const now = new Date().toISOString()
  const articles: DiscoveredArticle[] = []

  for (const ticker of tickers) {
    try {
      const res = await fetchWithTimeout('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          query: `${ticker.companyName} NSE stock news`,
          topic: 'news',
          max_results: 5,
        }),
      })

      if (res.status === 429 || res.status === 401) {
        console.warn(`[investing-pipeline] Tavily quota/auth issue (status ${res.status}) — stopping discovery`)
        break
      }
      if (!res.ok) {
        console.warn(`[investing-pipeline] Tavily request failed for "${ticker.companyName}": ${res.status}`)
        continue
      }

      const data = (await res.json()) as TavilyResponse
      for (const result of data.results ?? []) {
        articles.push({
          url: result.url,
          title: result.title,
          source: 'tavily',
          category: 'investing',
          topic: ticker.companyName,
          publishedAt: result.published_date ?? now,
          discoveredAt: now,
        })
      }
    } catch (err) {
      console.warn(`[investing-pipeline] Tavily discovery failed for "${ticker.companyName}":`, err)
    }
  }

  return articles
}
