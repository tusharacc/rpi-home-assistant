import { isRecord } from './relevance'

interface TavilyResult {
  title: string
  url: string
  content?: string
  published_date?: string
}

export function validateTavilyResponse(raw: unknown): TavilyResult[] | null {
  if (!isRecord(raw) || !Array.isArray(raw.results)) return null
  const results: TavilyResult[] = []
  for (const item of raw.results) {
    if (!isRecord(item)) continue
    const { title, url, content, published_date } = item
    if (typeof title !== 'string' || typeof url !== 'string') continue
    results.push({
      title, url,
      content: typeof content === 'string' ? content : undefined,
      published_date: typeof published_date === 'string' ? published_date : undefined,
    })
  }
  return results
}
