import { fetchEntities, type Snapshot } from './api'

let snapshot: Snapshot | null = null
let timer: number | undefined
let pending: AbortController | undefined
const listeners = new Set<() => void>()

export const getSnapshot = () => snapshot
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export async function refresh() {
  if (timer === undefined || pending) return
  const request = new AbortController()
  pending = request
  const timeout = window.setTimeout(() => request.abort(), 5000)
  try {
    const result = await fetchEntities(request.signal)
    if (pending === request) snapshot = result
  } catch {
    if (pending === request) snapshot = { status: 'offline', entities: [] }
  } finally {
    window.clearTimeout(timeout)
    if (pending === request) {
      pending = undefined
      listeners.forEach(listener => listener())
    }
  }
}

export function activate() {
  if (timer !== undefined) return
  timer = window.setInterval(refresh, 3000)
  void refresh()
}

export function deactivate() {
  window.clearInterval(timer)
  timer = undefined
  pending?.abort()
  pending = undefined
  snapshot = null
}
