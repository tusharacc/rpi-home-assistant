import { HomeAutomationView } from './HomeAutomationView'
import { activate, deactivate, refresh } from './store'
import { Home } from 'lucide-react'
import type { Plugin } from '../types'

export const homeAutomationPlugin: Plugin = {
  id: 'home-automation',
  name: 'Home Automation',
  finePrint: 'Devices & Scenes',
  icon: <Home size={18} />,
  contentMode: 'react',
  render: () => <HomeAutomationView plugin={homeAutomationPlugin} />,
  activate,
  deactivate,
  refresh,
}
