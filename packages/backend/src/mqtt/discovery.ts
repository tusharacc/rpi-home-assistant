import type { Entity } from './types'

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function topic(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && !/[+#\0]/.test(value)
}

export function safeParse(payload: string, id: string, type: string): Entity | undefined {
  let data: unknown
  try {
    data = JSON.parse(payload)
  } catch {
    return
  }
  if (!object(data)) return
  const { name, command_topic, state_topic, availability, availability_topic,
    min, max, step, options, unit_of_measurement, payload_on, payload_off } = data
  if (typeof name !== 'string' || !name.trim() ||
      (command_topic !== undefined && !topic(command_topic)) ||
      (state_topic !== undefined && !topic(state_topic)) ||
      (availability_topic !== undefined && !topic(availability_topic))) return

  let availabilityTopic = availability_topic
  let source = data
  if (Array.isArray(availability)) {
    const first: unknown = availability[0]
    if (!object(first) || !topic(first.topic)) return
    source = first
    availabilityTopic = first.topic
  } else if (availability !== undefined) {
    if (!topic(availability)) return
    availabilityTopic = availability
  }
  const { payload_available: online = data.payload_available ?? 'online',
    payload_not_available: offline = data.payload_not_available ?? 'offline' } = source
  if (typeof online !== 'string' || typeof offline !== 'string' || online === offline ||
      (unit_of_measurement !== undefined && typeof unit_of_measurement !== 'string') ||
      (payload_on !== undefined && typeof payload_on !== 'string') ||
      (payload_off !== undefined && typeof payload_off !== 'string') ||
      (min !== undefined && (typeof min !== 'number' || !Number.isFinite(min))) ||
      (max !== undefined && (typeof max !== 'number' || !Number.isFinite(max))) ||
      (min !== undefined && max !== undefined && min > max) ||
      (step !== undefined && (typeof step !== 'number' || !Number.isFinite(step) || step <= 0)) ||
      (options !== undefined && (!Array.isArray(options) || !options.every(v => typeof v === 'string')))) return

  return {
    id, type, name, commandTopic: command_topic, stateTopic: state_topic,
    availabilityTopic, online, offline, available: !availabilityTopic,
    min, max, step, options, unit: unit_of_measurement,
    payload_on: payload_on ?? 'ON', payload_off: payload_off ?? 'OFF',
  }
}
