import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Plugin } from '../types'
import { sendCommand, type Entity } from './api'
import { handlers, Reading } from './handlers'
import { getSnapshot, subscribe, refresh } from './store'
import styles from './HomeAutomation.module.css'

function Tile({ entity }: { entity: Entity }) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [requested, setRequested] = useState<string | number | null>(null)
  const showRequested = entity.available && entity.state === null && requested !== null
  const Body = entity.controllable ? handlers.get(entity.type) ?? Reading : Reading
  async function send(value: string | number) {
    setPending(true)
    setFailed(false)
    try {
      await sendCommand(entity.id, value)
      if (entity.state === null) setRequested(value)
      await refresh()
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }
  return <article className={styles.tile}>
    <small>{entity.type.replace(/_/g, ' ')}</small>
    <h2>{entity.name}</h2>
    {showRequested && <small>Last requested</small>}
    <Body entity={showRequested ? { ...entity, state: requested } : entity}
      send={send} disabled={pending || !entity.available} />
    {failed && <p role="alert">Command failed</p>}
  </article>
}

export function HomeAutomationView({ plugin }: { plugin: Plugin }) {
  const data = useSyncExternalStore(subscribe, getSnapshot)
  useEffect(() => {
    plugin.activate()
    return () => plugin.deactivate()
  }, [plugin])

  const message = !data ? 'Connecting…'
    : data.status === 'offline' ? 'Broker offline'
    : data.status === 'disabled' ? 'Home Automation disabled'
    : !data.entities.length ? 'Waiting for devices to announce themselves…' : null

  return <section className={styles.view}>
    <h1>Home Automation</h1>
    {message ? <p role="status">{message}</p> : <div className={styles.grid}>
      {data?.entities.map(entity => <Tile key={entity.id} entity={entity} />)}
    </div>}
  </section>
}
