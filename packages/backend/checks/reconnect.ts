import assert from 'node:assert/strict'
import { setup, post, withApi } from './helpers/fake'

async function check() {
  for (const status of ['disabled', 'offline']) {
    const { client, registry } = setup(status === 'disabled' ? '' : undefined)
    client.discover('switch/test', { name: 'A', state_topic: 'old', availability_topic: 'alive' })
    client.end()
    await withApi(registry, async url => {
      assert.deepEqual(await (await fetch(url)).json(), { status, entities: [] })
      assert.equal(await post(url, 'unknown', 'ON'), 503)
    })
    if (status === 'offline') {
      client.emit('error', Error('offline'))
      const filters = ['homeassistant/+/+/config', 'homeassistant/+/+/+/config']
      for (const filter of filters) assert.ok(client.subscriptions.delete(filter))
      client.connect()
      assert.deepEqual([...client.subscriptions], filters)
      assert.deepEqual(registry.snapshot(), { status: 'ok', entities: [] })
      client.discover('switch/new', { name: 'B', command_topic: 'new' })
      assert.equal(registry.publishCommand(registry.snapshot().entities[0].id, 'ON'), 'ok')
    }
  }
}
void check()
