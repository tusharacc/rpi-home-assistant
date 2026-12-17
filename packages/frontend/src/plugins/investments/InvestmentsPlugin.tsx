import { TrendingUp } from 'lucide-react'
import type { Plugin } from '../types'
import { InvestmentsView } from './InvestmentsView'

export const investmentsPlugin: Plugin = {
  id: 'investments',
  name: 'Investments',
  finePrint: 'Portfolio & Markets',
  icon: <TrendingUp size={18} />,
  contentMode: 'react',
  render: () => <InvestmentsView />,
  activate: () => {},
  deactivate: () => {},
  refresh: () => {},
}
