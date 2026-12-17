import assert from 'node:assert/strict'
import { loadMqttConfig } from '../src/mqtt/config'
import { DiscoveryRegistry } from '../src/mqtt/registry'
import { Fake } from './helpers/fake'

const url = 'mqtt://127.0.0.1:1883'
assert.deepEqual(loadMqttConfig({}), { url })
new DiscoveryRegistry(loadMqttConfig({ MQTT_URL: '' }), () => assert.fail()).start()
for (const MQTT_USERNAME of [undefined, 'test']) {
  for (const MQTT_PASSWORD of [undefined, 'fixture']) {
    let called = false
    new DiscoveryRegistry(loadMqttConfig({ MQTT_USERNAME, MQTT_PASSWORD }), (address, options) => {
      called = true
      assert.equal(address, url)
      assert.ok(options.reconnectPeriod)
      if (MQTT_USERNAME && MQTT_PASSWORD) {
        assert.equal(options.username, MQTT_USERNAME)
        assert.equal(options.password, MQTT_PASSWORD)
      } else {
        assert.ok(!('username' in options || 'password' in options))
      }
      return new Fake()
    }).start()
    assert.ok(called)
  }
}
