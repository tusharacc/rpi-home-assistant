import { isRecord } from './relevance'

interface TavilyResult {
  title: string
  url: string
  content?: string
  published_date?: string
}

// Tavily is an external API, so its JSON shape isn't guaranteed: anything that isn't an object
// with a results array yields no results, and entries without a non-empty string title and url
// are skipped (UC-009-AC8, UC-019).
export function parseTavilyResults(data: unknown): TavilyResult[] {
  if (!isRecord(data) || !Array.isArray(data.results)) return []

  const results: TavilyResult[] = []
  for (const entry of data.results as unknown[]) {
    if (!isRecord(entry)) continue
    const { title, url, content, published_date } = entry
    if (typeof title !== 'string' || !title.trim()) continue
    if (typeof url !== 'string' || !url.trim()) continue

    const result: TavilyResult = { title, url }
    if (typeof content === 'string') result.content = content
    if (typeof published_date === 'string') result.published_date = published_date
    results.push(result)
  }
  return results
}
