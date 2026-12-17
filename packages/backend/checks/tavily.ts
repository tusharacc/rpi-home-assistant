// Run from packages/backend with npx tsx checks/tavily.ts
import assert from 'node:assert/strict'
import { TAVILY_TOPICS } from '../src/news/config'
import { parseTavilyResults } from '../src/news/tavily-response'
import { discoverInvestingNews } from '../src/scripts/investing-pipeline/discover-news'
import { discoverFromTavily } from '../src/scripts/news-pipeline/discover/tavily'

const infosys = { symbol: 'INFY', companyName: 'Infosys Limited' }
const tcs = { symbol: 'TCS', companyName: 'Tata Consultancy Services Ltd.' }
const valid = { title: 'Infosys earnings', url: 'https://example.org/1' }
const mixed = { results: [
  null, {}, { title: 1, url: 'a' }, { title: 'b', url: false },
  { title: ' ', url: 'a' }, { title: 'b', url: '' }, { ...valid, published_date: 42 },
] }

async function check(): Promise<void> {
  assert.deepEqual(parseTavilyResults(mixed), [valid])
  for (const payload of [null, 'error', {}, { results: {} }, mixed]) {
    globalThis.fetch = async () => Response.json(payload)
    const general = await discoverFromTavily('stub')
    assert.deepEqual(general.map((article) => article.topic), payload === mixed ? TAVILY_TOPICS : [])
    assert.ok(general.every((article) => article.category === 'general' && article.url === valid.url))
  }

  const queries: string[] = []
  globalThis.fetch = async (_, options) => {
    queries.push(JSON.parse(String(options?.body)).query)
    if (queries.length === 1) return Response.json({ results: false })
    if (queries.length === 2) return new Response('invalid JSON')
    return Response.json({ results: [
      ...mixed.results,
      { title: 'TCS shares rise', url: 'https://example.org/tcs' },
      { title: 'Other', url: 'https://example.org/infy-outlook', published_date: '2026-07-01' },
      { title: 'xinfy and xtcs', url: 'https://example.org/2' },
    ] })
  }
  assert.deepEqual(await discoverInvestingNews([infosys], undefined), [])
  const articles = await discoverInvestingNews([tcs, infosys, infosys, tcs], 'stub')
  assert.equal(queries[2], '"Infosys Limited" INFY NSE share price news')
  assert.deepEqual(articles.map(({ title, topic }) => [title, topic]), [
    [valid.title, infosys.companyName], ['Other', infosys.companyName], ['TCS shares rise', tcs.companyName],
  ])
  assert.equal(articles[1].publishedAt, '2026-07-01')
  assert.ok(articles.every((article) => article.category === 'investing'))
}

check()
