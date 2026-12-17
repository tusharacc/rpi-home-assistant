export interface Entity {
  id: string
  name: string
  type: string
  state: string | number | null
  available: boolean
  controllable: boolean
  unit?: string
  payload_on: string
  payload_off: string
  min?: number
  max?: number
  step?: number
  options?: string[]
}

export interface Snapshot {
  status: 'ok' | 'offline' | 'disabled'
  entities: Entity[]
}

const url = '/api/ha/entities'

function validEntity(e: Partial<Entity>): e is Entity {
  return !!e && typeof e.name === 'string' && typeof e.type === 'string' &&
    typeof e.id === 'string' && typeof e.available === 'boolean' && typeof e.controllable === 'boolean' &&
    (e.state === null || typeof e.state === 'string' || Number.isFinite(e.state)) &&
    typeof e.payload_on === 'string' && typeof e.payload_off === 'string' &&
    (e.unit === undefined || typeof e.unit === 'string') &&
    [e.min, e.max, e.step].every(n => n === undefined || Number.isFinite(n)) &&
    (e.options === undefined || (Array.isArray(e.options) && e.options.every(v => typeof v === 'string')))
}

export async function fetchEntities(signal: AbortSignal): Promise<Snapshot> {
  const response = await fetch(url, { signal, cache: 'no-store' })
  if (!response.ok) throw Error('Fetch failed')
  const data = await response.json()
  if (!['ok', 'offline', 'disabled'].includes(data?.status) ||
      !Array.isArray(data.entities) || !data.entities.every(validEntity)) throw Error('Invalid entity list')
  return data
}

export async function sendCommand(id: string, value: string | number) {
  const response = await fetch(url + '/' + encodeURIComponent(id) + '/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value }),
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw Error('Command failed')
}
