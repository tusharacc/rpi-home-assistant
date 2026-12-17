import { createHash } from 'node:crypto'
import { connect, type IClientOptions } from 'mqtt'
import type { loadMqttConfig } from './config'
import { safeParse } from './discovery'
import { handlers } from './handlers'
import type { Entity } from './types'

export const MAX_ENTITIES = 500
export const MAX_PAYLOAD_BYTES = 16 * 1024
const discovery = /^homeassistant\/([^/]+)\/(?:[^/]+\/)?[^/]+\/config$/

interface Client {
  connected: boolean
  on(event: 'connect', listener: () => void): void
  on(event: 'error', listener: (error: Error) => void): void
  on(event: 'message', listener: (topic: string, payload: Buffer) => void): void
  subscribe(topic: string): void
  unsubscribe(topic: string): void
  publish(topic: string, payload: string): void
}
type Factory = (url: string, options: IClientOptions) => Client

export class DiscoveryRegistry {
  private client?: Client
  private entities = new Map<string, Entity>()
  // Several entities can share a state or availability topic.
  private values = new Map<string, string | null>()

  constructor(private config: ReturnType<typeof loadMqttConfig>, private factory: Factory = connect) {}

  start() {
    const { url, ...credentials } = this.config
    if (!url || this.client) return
    const client = this.factory(url, { ...credentials, reconnectPeriod: 3000, resubscribe: false })
    this.client = client
    client.on('error', () => console.warn('MQTT connection error'))
    client.on('connect', () => {
      for (const topic of this.values.keys()) client.unsubscribe(topic)
      this.values.clear()
      this.entities.clear()
      client.subscribe('homeassistant/+/+/config')
      client.subscribe('homeassistant/+/+/+/config')
    })
    client.on('message', (topic, payload) => this.receive(topic, payload))
  }

  get status() {
    return !this.config.url ? 'disabled' : this.client?.connected ? 'ok' : 'offline'
  }

  private updateAvailability(entity: Entity) {
    if (!entity.availabilityTopic) return
    const value = this.values.get(entity.availabilityTopic)
    if (value === entity.online) entity.available = true
    if (value === entity.offline) entity.available = false
  }

  private receive(topic: string, payload: Buffer) {
    if (!payload || payload.length > MAX_PAYLOAD_BYTES) {
      console.warn('MQTT dropped missing or oversized payload')
      return
    }
    const value = payload.toString()
    if (this.values.has(topic)) {
      this.values.set(topic, value)
      for (const entity of this.entities.values()) {
        if (entity.availabilityTopic === topic) this.updateAvailability(entity)
      }
    }
    const match = discovery.exec(topic)
    if (!match) return
    const id = createHash('sha256').update(topic).digest('hex')
    const previous = this.entities.get(id)
    if (!payload.length) {
      this.entities.delete(id)
    } else {
      if (!previous && this.entities.size >= MAX_ENTITIES) {
        console.warn('MQTT entity limit reached')
        return
      }
      const entity = safeParse(value, id, match[1])
      if (!entity) {
        console.warn('MQTT ignored malformed discovery', id)
        return
      }
      this.entities.set(id, entity)
      for (const key of [entity.stateTopic, entity.availabilityTopic]) {
        if (key && !this.values.has(key)) {
          this.values.set(key, null)
          this.client?.subscribe(key)
        }
      }
      this.updateAvailability(entity)
    }
    if (previous) {
      for (const key of new Set([previous.stateTopic, previous.availabilityTopic])) {
        if (key && !Array.from(this.entities.values()).some(e => e.stateTopic === key || e.availabilityTopic === key)) {
          this.values.delete(key)
          this.client?.unsubscribe(key)
        }
      }
    }
  }

  snapshot() {
    const status = this.status
    const entities = status === 'ok' ? Array.from(this.entities.values(), entity => {
      const { id, name, type, available, min, max, step, options, unit, payload_on, payload_off } = entity
      const handler = handlers.get(type)
      const raw = entity.stateTopic && this.values.get(entity.stateTopic)
      const state = raw == null ? null : handler?.normalize(raw) ?? raw
      return {
        id, name, type, available, state, min, max, step, options, unit, payload_on, payload_off,
        controllable: !!(entity.commandTopic && handler?.controllable),
      }
    }) : []
    return { status, entities }
  }

  publishCommand(id: string, value: unknown): 'unavailable' | 'invalid' | 'not_found' | 'ok' {
    if (!this.client?.connected) return 'unavailable'
    const entity = this.entities.get(id)
    if (!entity) return 'not_found'
    const result = handlers.get(entity.type)?.validate?.(entity, value)
    if (!entity.commandTopic || !result?.ok) return 'invalid'
    if (!entity.available) return 'unavailable'
    try {
      this.client.publish(entity.commandTopic, result.payload)
      return 'ok'
    } catch {
      return 'unavailable'
    }
  }
}
