import assert from 'node:assert/strict'
import { setup, post, withApi } from './helpers/fake'

const { client, registry } = setup()
const types = ['switch', 'number', 'select', 'sensor', 'binary_sensor', 'custom']
for (const type of types) {
  client.discover(type + '/node/test', {
    name: type, state_topic: type, command_topic: type + '/set',
    payload_on: 'YES', payload_off: 'NO', options: ['eco', 'boost'], min: 0, max: 1, step: 0.1,
  })
  client.message(type, '1')
}
client.discover('switch/missing', { name: 'Missing' })
void withApi(registry, async url => {
  const get = async () => (await (await fetch(url)).json() as ReturnType<typeof registry.snapshot>).entities
  const entities = await get()
  assert.deepEqual(entities.slice(0, 6).map(e => [e.type, e.name, e.state, e.available, e.controllable]),
    types.map((type, i) => [type, type, i === 1 ? 1 : '1', true, i < 3]))
  assert.equal(entities[6].controllable, false)
  assert.equal(await post(url, 'missing', 0), 404)
  for (const [index, value] of [[0, 'ON'], [1, 2], [1, -1], [1, 0.15], [1, '1'],
    [2, 'bad'], [3, 'YES'], [4, 'YES'], [5, 'YES'], [6, 'ON']] as const) {
    assert.equal(await post(url, entities[index].id, value), 400)
  }
  assert.deepEqual(client.sent, [])
  for (const [index, value] of ['YES', 0.3, 'eco'].entries()) {
    assert.equal(await post(url, entities[index].id, value), 200)
  }
  assert.deepEqual(client.sent, [['switch/set', 'YES'], ['number/set', '0.3'], ['select/set', 'eco']])
  client.discover('switch/missing', '')
  assert.equal((await get()).length, 6)
})
