import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import {
  matchesInterestKeywords, parseThreshold, passesGate, validateClassificationResponse,
} from '../src/news/relevance'
import type { PaywallTagged } from '../src/scripts/news-pipeline/paywall'

const samples = [
  ['Critical CVE disclosed today', 'vulnerability', 0.98],
  ['Major ransomware attack shuts down national hospitals', 'major-incident', 0.95],
  ['Persistent episodic memory for AI agents', 'ai-memory', 0.75],
  ['Open-source AI repo gains 80,000 stars overnight', 'viral-project', 0.99],
  ['Startup raises Series B funding', null, 0.02],
  ['AI policy consultation opens', null, 0.05],
  ['New language model release', null, 0.1],
  ['Stock market closes higher', null, 0],
] as const
const results = samples.map(([, relevanceArea, relevanceScore], index) => ({
  index, topic: 'sample', relevanceScore, relevanceArea, clickbaitScore: 0, aiNoiseScore: 0,
}))
const articles: PaywallTagged[] = samples.map(([title], i) => ({
  title, description: 'sample snippet', url: 'https://example.org/' + i, urlHash: String(i),
  titleHash: String(i), source: 'sample', category: 'general', topic: null, mergedSources: [],
  publishedAt: new Date().toISOString(), discoveredAt: new Date().toISOString(), paywallStatus: 'free',
}))
const reply = (items: unknown) => Response.json({
  choices: [{ message: { content: JSON.stringify({ results: items }) } }],
})

async function check(dir: string) {
  for (const value of [undefined, '', ' ', '-1', 'Infinity', '1.1', 'bad']) assert.equal(parseThreshold(value), 0.75)
  for (const value of [0, 0.9, 1]) assert.equal(parseThreshold(String(value)), value)
  for (const [title] of samples.slice(0, 4)) assert(matchesInterestKeywords(title))
  assert(!matchesInterestKeywords('Open-source outage monitor', true))
  assert(!matchesInterestKeywords('Stock market update'))
  assert(passesGate({ category: 'investing' }, 1))
  assert(!passesGate({ category: 'general', relevanceArea: 'ai-memory', relevanceScore: 0.749 }, 0.75))
  assert(!passesGate({ category: 'general', relevanceArea: null, relevanceScore: 1 }, 0.75))
  for (const patch of [
    { index: 1 }, { index: -1 }, { index: 0.5 }, { topic: null }, { relevanceArea: 'policy' },
    { relevanceScore: '1' }, { relevanceScore: NaN }, { clickbaitScore: -1 }, { aiNoiseScore: 2 },
  ]) assert.equal(validateClassificationResponse({ results: [{ ...results[0], ...patch }] }, 1), null)
  for (const raw of [null, [], {}, { results: [] }, { results: [null] }]) {
    assert.equal(validateClassificationResponse(raw, 1), null)
  }
  assert.equal(validateClassificationResponse({ results: [results[0], results[0]] }, 2), null)

  const deploy = readFileSync(join(__dirname, '../../../scripts/deploy-to-pi.sh'), 'utf8')
  assert.match(deploy, /^PUSH_LOCAL_DB=0$/m)
  assert.match(deploy, /if \[\[ "\$PUSH_LOCAL_DB" -eq 1 \]\]; then[^]*?scp packages\/backend\/data\/news\.db/)
  assert.equal(deploy.match(/^\s*scp .*news\.db/gm)?.length, 1)

  // Redirect paths before loading the DB singleton or the pipeline's dotenv bootstrap.
  const paths = require('../src/paths')
  const cached = require.cache[require.resolve('../src/paths')]
  assert(cached)
  cached.exports = { ...paths, DATA_DIR: dir, REPO_ROOT: dir }
  process.env.NEWS_RELEVANCE_MIN = '0.75'
  const db: typeof import('../src/news/db') = require('../src/news/db')
  const { storeArticles }: typeof import('../src/scripts/news-pipeline') = require('../src/scripts/news-pipeline')
  const { purgeOfftopic }: typeof import('../src/scripts/purge-offtopic-news') = require('../src/scripts/purge-offtopic-news')
  const { classifyArticles }: typeof import('../src/scripts/news-pipeline/classify') = require('../src/scripts/news-pipeline/classify')
  const file = join(dir, 'news.db')
  const legacy = new Database(file)
  legacy.exec(`CREATE TABLE articles(id INTEGER PRIMARY KEY, url TEXT, url_hash TEXT UNIQUE,
    title TEXT, title_hash TEXT, category TEXT, source TEXT, topic TEXT, published_at TEXT,
    discovered_at TEXT, status TEXT DEFAULT 'new', quality_score REAL, clickbait_score REAL,
    ai_noise_score REAL, paywall_status TEXT, is_original INTEGER, merged_sources TEXT, expires_at TEXT);
    INSERT INTO articles(category,status,topic) VALUES
      ('general','new',NULL), ('research','saved',NULL), ('investing','new','Company')`)
  legacy.close()
  const conn = db.getDb()
  assert.equal(conn.name, file)
  try {
    db.insertArticle({
      ...articles[0], urlHash: 'company', category: 'investing', topic: 'Second Company',
      qualityScore: 1, clickbaitScore: null, aiNoiseScore: null, isOriginal: false,
      expiresAt: new Date().toISOString(),
    })
    assert.equal(db.findArticleByUrlHash('company')?.relevanceScore, null)
    const baseline = conn.prepare("SELECT * FROM articles WHERE category='investing'").all()
    assert.deepEqual(purgeOfftopic(false, false), { matched: 1, deleted: 0, savedKept: 1 })
    assert.equal(db.getQueue('balanced').length, 2)
    const investing: PaywallTagged = { ...articles[0], category: 'investing', topic: 'Company' }
    globalThis.fetch = async () => { throw Error('unexpected request') }
    delete process.env.OPENAI_API_KEY
    process.env.OPENAI_MODEL = 'mock'
    const bypass = await classifyArticles([investing])
    assert(bypass.ok && bypass.articles[0] === investing)
    await storeArticles(articles)
    process.env.OPENAI_API_KEY = 'mock'
    delete process.env.OPENAI_MODEL
    await storeArticles(articles)
    process.env.OPENAI_MODEL = 'mock'
    await storeArticles(articles)
    globalThis.fetch = async () => reply(results.slice(1))
    await storeArticles(articles)
    globalThis.fetch = async () => new Response('bad JSON')
    await storeArticles(articles)
    assert.equal(db.getQueue('balanced').length, 2)
    let calls = 0
    let prompt = ''
    globalThis.fetch = async (_, options) => {
      if (++calls === 1) return new Response(null, { status: 503 })
      prompt = String(options?.body)
      return reply([...results].reverse())
    }
    await storeArticles([...Array.from({ length: 10 }, () => articles[0]), ...articles])
    assert.equal(calls, 2)
    assert(prompt.includes('Critical CVE disclosed today — sample snippet'))
    for (const [i, article] of articles.entries()) {
      const stored = db.findArticleByUrlHash(article.urlHash)
      assert.equal(Boolean(stored), i < 4, article.title)
      console.log(stored ? 'PASS' : 'DROP', article.title)
      if (stored) {
        assert.equal(stored.relevanceScore, results[i].relevanceScore)
        assert.equal(stored.relevanceArea, results[i].relevanceArea)
      }
    }
    assert.equal(purgeOfftopic(true, false).deleted, 1)
    assert.equal(purgeOfftopic(true, false).deleted, 0)
    assert.equal(db.getQueue('balanced').length, 5)
    assert.equal(purgeOfftopic(true, true).deleted, 1)
    assert.equal(purgeOfftopic(true, true).deleted, 0)
    assert.equal(db.getQueue('balanced').length, 4)
    assert.deepEqual(db.getInvestingArticles().map((a) => a.topic).sort(), ['Company', 'Second Company'])
    assert.deepEqual(conn.prepare("SELECT * FROM articles WHERE category='investing'").all(), baseline)
  } finally {
    conn.close()
  }
  delete require.cache[require.resolve('../src/news/db')]
  const reopened: typeof db = require('../src/news/db')
  assert.equal(reopened.getQueue('balanced').length, 4)
  reopened.getDb().close()
}

const dir = mkdtempSync(join(tmpdir(), 'news-check-'))
check(dir).catch((error) => {
  console.error(error)
  process.exitCode = 1
}).finally(() => rmSync(dir, { recursive: true, force: true }))
