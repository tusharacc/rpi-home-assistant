# Requirements changelog

Newest first. One entry per factory iteration.

## v2 — 2026-12-17 — task `t-20261217-2670`

- **Added**: UC-017
- **Changed**: UC-001 (acceptance_criteria, extensions)
- **New actors**: A-mqtt

The Home Automation placeholder becomes a live tab backed by MQTT auto-discovery with touch control of switch, number and select entities. The requirements record the no-auth, home-LAN-only decision and its risk.

## v1 — 2026-12-14 — task `t-20261214-e299`

- **Added**: UC-001, UC-002, UC-003, UC-004, UC-005, UC-006, UC-007, UC-008, UC-009, UC-010, UC-011, UC-012, UC-013, UC-014, UC-015
- **New actors**: A-owner, A-installer, A-scheduler, A-epaper, A-sources, A-openai, A-os

No requirements model existed, so the current behaviour was reverse-engineered from the code and compared against the README, CLAUDE.md and the v0.1–v0.3 requirement documents. Where they disagree, the use cases follow the code and each difference is listed as a gap.
