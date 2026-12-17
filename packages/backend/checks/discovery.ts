import assert from 'node:assert/strict'
import { MAX_ENTITIES, MAX_PAYLOAD_BYTES } from '../src/mqtt/registry'
import { setup } from './helpers/fake'

const { client, registry } = setup()
const topic = 'homeassistant/sensor/test/config'
for (const data of [null, [], 5, {}, { name: 3 }, { name: 'x', state_topic: '#' },
  { name: 'x', command_topic: {} }, { name: 'x', availability: [null] },
  { name: 'x', options: [4] }, { name: 'x', step: 0 }]) client.discover('sensor/test', data)
client.emit('message', topic, undefined)
client.message(topic, '{')
client.discover('sensor/test', { name: 'x'.repeat(MAX_PAYLOAD_BYTES) })
assert.equal(registry.snapshot().entities.length, 0)

client.discover('sensor/test', { name: 'A', availability: [{ topic: 'alive', payload_available: 'Y',
  payload_not_available: 'N' }], state_topic: 'temp' })
client.message('temp', '20')
client.message('alive', 'Y')
client.discover('sensor/b', { name: 'B', state_topic: 'temp' })
assert.deepEqual(registry.snapshot().entities.map(e => [e.available, e.state]), [[true, '20'], [true, '20']])
client.message('alive', 'N')
assert.equal(registry.snapshot().entities[0].available, false)
client.discover('sensor/test', '')
assert.ok(!client.subscriptions.has('alive') && client.subscriptions.has('temp'))
client.discover('sensor/b', '')
assert.ok(!client.subscriptions.has('temp'))
for (let i = 0; i <= MAX_ENTITIES; i++) client.discover('sensor/' + i, { name: String(i) })
client.discover('sensor/0', { name: 'Updated' })
assert.equal(registry.snapshot().entities.length, MAX_ENTITIES)
assert.equal(registry.snapshot().entities[0].name, 'Updated')
