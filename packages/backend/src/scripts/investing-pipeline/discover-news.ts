import type { DiscoveredArticle } from '../../news/types'
import type { TickerConfig } from '../../news/investing-config'
import { fetchWithTimeout } from '../../news/fetch-with-timeout'
import { parseTavilyResults } from '../../news/tavily-response'

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function isRelevantToTicker(result: { title: string; url: string }, ticker: TickerConfig): boolean {
  const text = ` ${normalize(result.title + ' ' + result.url)} `
  const company = normalize(ticker.companyName).replace(/(?:\b(?:ltd|limited|corp|corporation) *)+$/, '').trim()
  const symbol = normalize(ticker.symbol)
  return (!!company && text.includes(` ${company} `)) || (!!symbol && text.includes(` ${symbol} `))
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
          query: `"${ticker.companyName}" ${ticker.symbol} NSE share price news`,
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

      const results = parseTavilyResults(await res.json())
      const relevant = results.filter((result) => isRelevantToTicker(result, ticker))
      if (relevant.length < results.length) {
        console.debug(`[investing-pipeline] Dropped ${results.length - relevant.length} unrelated results for ${ticker.symbol}`)
      }
      for (const result of relevant) {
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
