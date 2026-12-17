import { Router } from 'express'
import type { DiscoveryRegistry } from '../mqtt/registry'

export function createHaRouter(registry: DiscoveryRegistry) {
  const router = Router()
  router.get('/ha/entities', (_req, res) => res.json(registry.snapshot()))
  router.post('/ha/entities/:id/command', (req, res) => {
    const status = registry.publishCommand(req.params.id, req.body?.value)
    const codes = { ok: 200, unavailable: 503, invalid: 400, not_found: 404 }
    res.status(codes[status]).json({ status })
  })
  return router
}
