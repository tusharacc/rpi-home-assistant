import type { Handler } from './types'

const raw = (state: string) => state
const readOnly: Handler = { controllable: false, normalize: raw }

export const handlers = new Map<string, Handler>([
  ['switch', {
    controllable: true,
    normalize: raw,
    validate({ payload_on = 'ON', payload_off = 'OFF' }, value) {
      return value === payload_on || value === payload_off
        ? { ok: true, payload: value }
        : { ok: false }
    },
  }],
  ['number', {
    controllable: true,
    normalize: state => state.trim() && Number.isFinite(Number(state)) ? Number(state) : state,
    validate({ min, max, step }, value) {
      if (typeof value !== 'number' || !Number.isFinite(value) ||
          (min !== undefined && value < min) || (max !== undefined && value > max)) {
        return { ok: false }
      }
      if (step !== undefined) {
        const ticks = value / step
        if (!Number.isFinite(ticks) || Math.abs(ticks - Math.round(ticks)) > 1e-8) return { ok: false }
      }
      return { ok: true, payload: String(value) }
    },
  }],
  ['select', {
    controllable: true,
    normalize: raw,
    validate({ options }, value) {
      return typeof value === 'string' && options?.includes(value)
        ? { ok: true, payload: value }
        : { ok: false }
    },
  }],
  ['sensor', readOnly],
  ['binary_sensor', readOnly],
])
