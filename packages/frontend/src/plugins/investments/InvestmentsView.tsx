import { useState } from 'react'
import type { ArticleReaderRequest } from '../news/OtherNews/types'
import { ArticleReaderModal } from '../news/OtherNews/ArticleReaderModal'
import { InvestingView } from './InvestingView'

const containerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  overflow: 'hidden',
}

const scrollAreaStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
}

export function InvestmentsView() {
  const [reader, setReader] = useState<ArticleReaderRequest | null>(null)

  return (
    <div style={containerStyle}>
      <div style={scrollAreaStyle}>
        <InvestingView onOpenArticle={setReader} />
      </div>
      {reader && (
        <ArticleReaderModal
          url={reader.url}
          title={reader.title}
          onClose={() => setReader(null)}
          onNavigate={setReader}
        />
      )}
    </div>
  )
}
