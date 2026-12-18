# Requirements changelog

Newest first. One entry per factory iteration.

## v5 — 2026-12-18 — task `t-20261218-8b29`

- **Added**: UC-022
- **New actors**: A-led-panels

Adds a standalone, autonomous retro-game LED animation sketch for five daisy-chained 8x8 WS2812B panels on a NodeMCU ESP8266, with host-testable pure logic. Wi-Fi/MQTT/DeskOS integration is deferred to a follow-up task.

## v4 — 2026-12-17 — task `t-20261216-4974`

- **Added**: UC-016
- **Changed**: UC-002 (acceptance_criteria), UC-009 (acceptance_criteria, extensions, main_flow, postconditions, sequence)

The News feed must be strictly limited to security, AI-memory and viral-project topics, and an empty feed is preferred to a noisy one. The gate fails closed when classification is unavailable, and existing off-topic rows need a safe cleanup that spares investing data. This task wrote its changes as v2 against an older main; when merging main (v3, the investing tab) its UC-009 criteria AC8–AC15 became AC9–AC16, after the investing task's UC-009-AC8.

## v3 — 2026-12-17 — task `t-20261215-c8b5`

- **Added**: UC-018, UC-019, UC-020, UC-021
- **Changed**: UC-001 (acceptance_criteria, extensions), UC-009 (acceptance_criteria, extensions)
- **New actors**: A-yahoo

The Investments placeholder becomes the investing tab: holdings and watchlist cards with company-filtered Tavily news and a 90-day Yahoo price trend, refreshed by its own pipeline on a 20-hour timer. General Tavily discovery now tolerates malformed responses (UC-009). This task first wrote its use cases as UC-001–UC-005 against an older main; they were renumbered onto main's model when merging it, and its general-Tavily use case was folded into UC-009.

## v2 — 2026-12-17 — task `t-20261217-2670`

- **Added**: UC-017
- **Changed**: UC-001 (acceptance_criteria, extensions)
- **New actors**: A-mqtt

The Home Automation placeholder becomes a live tab backed by MQTT auto-discovery with touch control of switch, number and select entities. The requirements record the no-auth, home-LAN-only decision and its risk.

## v1 — 2026-12-14 — task `t-20261214-e299`

- **Added**: UC-001, UC-002, UC-003, UC-004, UC-005, UC-006, UC-007, UC-008, UC-009, UC-010, UC-011, UC-012, UC-013, UC-014, UC-015
- **New actors**: A-owner, A-installer, A-scheduler, A-epaper, A-sources, A-openai, A-os

No requirements model existed, so the current behaviour was reverse-engineered from the code and compared against the README, CLAUDE.md and the v0.1–v0.3 requirement documents. Where they disagree, the use cases follow the code and each difference is listed as a gap.
