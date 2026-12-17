import { useState, type ComponentType } from 'react'
import { ChevronDown, Minus, Plus } from 'lucide-react'
import type { Entity } from './api'
import styles from './HomeAutomation.module.css'

interface Props {
  entity: Entity
  send: (value: string | number) => void
  disabled: boolean
}

export function Reading({ entity }: Props) {
  return <strong>{entity.available ? entity.state ?? 'Unknown' : 'Unavailable'}
    {entity.available && entity.state != null && entity.unit && <small> {entity.unit}</small>}
  </strong>
}

function Toggle({ entity, send, disabled }: Props) {
  const on = entity.state === entity.payload_on
  return <button role="switch" aria-checked={on} aria-label={entity.name} disabled={disabled}
    onClick={() => send(on ? entity.payload_off : entity.payload_on)}>
    {entity.available ? on ? 'On' : entity.state === entity.payload_off ? 'Off' : 'Unknown' : 'Unavailable'}
    <span className={styles.track} />
  </button>
}

function Stepper(props: Props) {
  const { entity, send, disabled } = props
  const { state, min = -Infinity, max = Infinity, step = 1 } = entity
  const current = typeof state === 'number' ? state : Math.max(min, Math.min(max, 0))
  // Align to multiples of step even if the reported state or bounds are off-grid.
  function next(direction: number) {
    const ticks = Math.floor(direction * current / step + 1e-8) + 1
    const value = Number((direction * ticks * step).toPrecision(14))
    return Number.isFinite(value) && value >= min && value <= max ? value : undefined
  }
  const lower = next(-1)
  const higher = next(1)
  return <div className={styles.stepper}>
    <button aria-label={'Decrease ' + entity.name} disabled={disabled || lower === undefined}
      onClick={() => lower !== undefined && send(lower)}><Minus /></button>
    <Reading {...props} />
    <button aria-label={'Increase ' + entity.name} disabled={disabled || higher === undefined}
      onClick={() => higher !== undefined && send(higher)}><Plus /></button>
  </div>
}

function Choices(props: Props) {
  const [open, setOpen] = useState(false)
  const { entity, disabled, send } = props
  return <>
    <button disabled={disabled || !entity.options?.length} aria-expanded={open && !disabled}
      onClick={() => setOpen(!open)}><Reading {...props} /><ChevronDown /></button>
    {open && !disabled && entity.options?.map((option, i) =>
      <button key={i} aria-pressed={option === entity.state}
        onClick={() => { setOpen(false); send(option) }}>{option}</button>)}
  </>
}

export const handlers = new Map<string, ComponentType<Props>>([
  ['switch', Toggle],
  ['number', Stepper],
  ['select', Choices],
  ['sensor', Reading],
  ['binary_sensor', Reading],
])
