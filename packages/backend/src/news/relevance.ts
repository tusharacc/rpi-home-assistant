import type { Article } from './types'

export const RELEVANCE_AREAS = ['vulnerability', 'major-incident', 'ai-memory', 'viral-project'] as const
export type RelevanceArea = typeof RELEVANCE_AREAS[number]

export const RELEVANCE_KEYWORDS = /\b(cves?|vulnerabilit(?:y|ies)|exploits?|critical bugs?|zero[- ]day|ransomware|cyber[- ]?attacks?|breach(?:es)?|outages?|open[- ]source|viral|github)\b/i
const MEMORY = /\bmemor(?:y|ies)\b/i

export function matchesInterestKeywords(text: string, memoryOnly = false): boolean {
  return MEMORY.test(text) || (!memoryOnly && RELEVANCE_KEYWORDS.test(text))
}

function score(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1
}

export function parseThreshold(value?: string): number {
  const number = value?.trim() ? Number(value) : NaN
  return score(number) ? number : 0.75
}

function area(value: unknown): value is RelevanceArea {
  return RELEVANCE_AREAS.some((name) => name === value)
}

type GateInput = Pick<Article, 'category' | 'relevanceScore' | 'relevanceArea'>

export function passesGate(article: GateInput, min: number): boolean {
  return article.category === 'investing' ||
    (score(article.relevanceScore) && article.relevanceScore >= min && area(article.relevanceArea))
}

interface Classification {
  topic: string
  clickbaitScore: number
  aiNoiseScore: number
  relevanceScore: number
  relevanceArea: RelevanceArea | null
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateClassificationResponse(raw: unknown, batchSize: number): Classification[] | null {
  if (!isRecord(raw) || !Array.isArray(raw.results) || raw.results.length !== batchSize) return null
  const ordered: Classification[] = []
  for (const item of raw.results) {
    if (!isRecord(item)) return null
    const { index, topic, clickbaitScore, aiNoiseScore, relevanceScore, relevanceArea } = item
    if (
      typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= batchSize ||
      ordered[index] || typeof topic !== 'string' || !score(clickbaitScore) || !score(aiNoiseScore) ||
      !score(relevanceScore) || (relevanceArea !== null && !area(relevanceArea))
    ) return null
    ordered[index] = { topic, clickbaitScore, aiNoiseScore, relevanceScore, relevanceArea }
  }
  return ordered
}
