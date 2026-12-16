# Requirements changelog

Newest first. One entry per factory iteration.

## v2 — 2026-12-16 — task `t-20261216-4974`

- **Added**: UC-016
- **Changed**: UC-002 (acceptance_criteria), UC-009 (acceptance_criteria, extensions, main_flow, postconditions, sequence)

The News feed must be strictly limited to security, AI-memory and viral-project topics, and an empty feed is preferred to a noisy one. The gate fails closed when classification is unavailable, and existing off-topic rows need a safe cleanup that spares investing data.

## v1 — 2026-12-14 — task `t-20261214-e299`

- **Added**: UC-001, UC-002, UC-003, UC-004, UC-005, UC-006, UC-007, UC-008, UC-009, UC-010, UC-011, UC-012, UC-013, UC-014, UC-015
- **New actors**: A-owner, A-installer, A-scheduler, A-epaper, A-sources, A-openai, A-os

No requirements model existed, so the current behaviour was reverse-engineered from the code and compared against the README, CLAUDE.md and the v0.1–v0.3 requirement documents. Where they disagree, the use cases follow the code and each difference is listed as a gap.
