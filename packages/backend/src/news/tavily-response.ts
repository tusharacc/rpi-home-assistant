interface TavilyResult {
  title: string
  url: string
  published_date?: string
}

// Tavily is an external API, so its JSON shape isn't guaranteed.
export function parseTavilyResults(data: unknown): TavilyResult[] {
  if (!data || typeof data !== 'object' || !('results' in data) || !Array.isArray(data.results)) {
    return []
  }

  const results: TavilyResult[] = []
  const entries: unknown[] = data.results
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue
    if (!('title' in entry) || typeof entry.title !== 'string' || !entry.title.trim()) continue
    if (!('url' in entry) || typeof entry.url !== 'string' || !entry.url.trim()) continue

    const result: TavilyResult = { title: entry.title, url: entry.url }
    if ('published_date' in entry && typeof entry.published_date === 'string') {
      result.published_date = entry.published_date
    }
    results.push(result)
  }
  return results
}
