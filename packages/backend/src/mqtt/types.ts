export interface Metadata {
  min?: number
  max?: number
  step?: number
  options?: string[]
  unit?: string
  payload_on?: string
  payload_off?: string
}

export interface Entity extends Metadata {
  id: string
  type: string
  name: string
  stateTopic?: string
  commandTopic?: string
  availabilityTopic?: string
  online: string
  offline: string
  available: boolean
}

export interface Handler {
  controllable: boolean
  normalize: (state: string) => string | number
  validate?: (entity: Entity, value: unknown) => { ok: true; payload: string } | { ok: false }
}
