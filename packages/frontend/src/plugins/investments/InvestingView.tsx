import { useEffect, useState } from 'react'
import { TrendingUp } from 'lucide-react'
import type { ArticleReaderRequest, InvestingResponse, TickerNews } from '../news/OtherNews/types'
import { ArticleCard } from '../news/OtherNews/ArticleCard'
import { PriceTrendChart } from './PriceTrendChart'
import { postArticleAction } from '../news/OtherNews/api'

function isInvestingResponse(value: unknown): value is InvestingResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as Record<string, unknown>).holdings) &&
    Array.isArray((value as Record<string, unknown>).watchlist)
  )
}

const sectionHeadingStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: '0.68rem',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: 'var(--text-secondary)',
  padding: '1rem 1rem 0.5rem',
}

const tickerBlockStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--border-subtle)',
}

const tickerHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '0.75rem',
  padding: '0.75rem 1rem 0.25rem',
}

const tickerNameStyle: React.CSSProperties = {
  fontSize: '0.9rem',
  color: 'var(--text-primary)',
}

const emptyStateStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  height: '100%',
  gap: '10px',
  fontFamily: 'var(--font-mono)',
  color: 'var(--text-muted)',
  fontSize: '0.72rem',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  padding: '2rem 1rem',
  textAlign: 'center',
}

function TickerBlock({
  ticker,
  onAction,
  onOpenArticle,
}: {
  ticker: TickerNews
  onAction: (id: number, action: 'save' | 'ignore' | 'read') => void
  onOpenArticle: (request: ArticleReaderRequest) => void
}) {
  return (
    <div style={tickerBlockStyle}>
      <div style={tickerHeaderStyle}>
        <div>
          <div style={tickerNameStyle}>{ticker.symbol}</div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{ticker.companyName}</div>
        </div>
        <PriceTrendChart priceHistory={ticker.priceHistory} />
      </div>
      {ticker.articles.length === 0 ? (
        <div style={{ ...emptyStateStyle, padding: '0.5rem 1rem 1rem', height: 'auto' }}>No recent news</div>
      ) : (
        ticker.articles.map((article) => (
          <ArticleCard key={article.id} article={article} onAction={onAction} onOpenArticle={onOpenArticle} />
        ))
      )}
    </div>
  )
}

export function InvestingView({
  onOpenArticle,
}: {
  onOpenArticle: (request: ArticleReaderRequest) => void
}) {
  const [data, setData] = useState<InvestingResponse | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/news/investing')
      .then((res) => res.json())
      .then((d: unknown) => {
        if (!cancelled && isInvestingResponse(d)) setData(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const applyAction = (id: number, action: 'save' | 'ignore' | 'read') => {
    setData((prev) => {
      if (!prev) return prev
      if (action !== 'ignore') return prev
      const stripArticle = (list: TickerNews[]) =>
        list.map((t) => ({ ...t, articles: t.articles.filter((a) => a.id !== id) }))
      return { holdings: stripArticle(prev.holdings), watchlist: stripArticle(prev.watchlist) }
    })
    postArticleAction(id, action)
  }

  if (data && data.holdings.length === 0 && data.watchlist.length === 0) {
    return (
      <div style={emptyStateStyle}>
        <TrendingUp size={28} strokeWidth={1} />
        No holdings or watchlist tickers configured yet.
      </div>
    )
  }

  return (
    <div>
      {data && data.holdings.length > 0 && (
        <>
          <div style={sectionHeadingStyle}>Holdings</div>
          {data.holdings.map((ticker) => (
            <TickerBlock key={ticker.symbol} ticker={ticker} onAction={applyAction} onOpenArticle={onOpenArticle} />
          ))}
        </>
      )}
      {data && data.watchlist.length > 0 && (
        <>
          <div style={sectionHeadingStyle}>Watchlist</div>
          {data.watchlist.map((ticker) => (
            <TickerBlock key={ticker.symbol} ticker={ticker} onAction={applyAction} onOpenArticle={onOpenArticle} />
          ))}
        </>
      )}
    </div>
  )
}
