import { EventEmitter, once } from 'node:events'
import express from 'express'
import { loadMqttConfig } from '../../src/mqtt/config'
import { DiscoveryRegistry } from '../../src/mqtt/registry'
import { createHaRouter } from '../../src/routes/homeassistant'

export class Fake extends EventEmitter {
  connected = false
  subscriptions = new Set<string>()
  sent: string[][] = []
  connect() { this.connected = true; this.emit('connect') }
  end() { this.connected = false; this.emit('close') }
  subscribe(topic: string) { this.subscriptions.add(topic) }
  unsubscribe(topic: string) { this.subscriptions.delete(topic) }
  publish(topic: string, value: string) { this.sent.push([topic, value]) }
  message(topic: string, value: string) { this.emit('message', topic, Buffer.from(value)) }
  discover(path: string, data: unknown) {
    this.message('homeassistant/' + path + '/config', data === '' ? '' : JSON.stringify(data))
  }
}

export function setup(url?: string) {
  const client = new Fake()
  const registry = new DiscoveryRegistry(loadMqttConfig({ MQTT_URL: url }), () => client)
  registry.start()
  client.connect()
  return { client, registry }
}

export async function withApi(registry: DiscoveryRegistry, run: (url: string) => Promise<void>) {
  const server = express().use(express.json()).use('/api', createHaRouter(registry)).listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing port')
    await run('http://127.0.0.1:' + address.port + '/api/ha/entities')
  } finally {
    server.close()
  }
}

export async function post(url: string, id: string, value: unknown) {
  const response = await fetch(url + '/' + id + '/command', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value, topic: 'override', command_topic: 'override' }),
  })
  return response.status
}
