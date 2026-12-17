export function loadMqttConfig(env: NodeJS.ProcessEnv) {
  const { MQTT_URL, MQTT_USERNAME, MQTT_PASSWORD } = env
  return {
    url: MQTT_URL ?? 'mqtt://127.0.0.1:1883',
    ...(MQTT_USERNAME && MQTT_PASSWORD
      ? { username: MQTT_USERNAME, password: MQTT_PASSWORD }
      : {}),
  }
}
