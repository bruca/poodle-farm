---
name: poodle-backend
description: Extend and test Poodle Farm Express APIs, anonymous sessions, state-store behavior, input validation, JSON errors, health checks, and persistence boundaries. Use for work in src/server, API contracts, server lifecycle, or save and load behavior.
---

# Poodle Backend

## Workflow

1. Read `docs/api.md`, `docs/architecture.md`, and the relevant gameplay rules.
2. Keep route concerns in `src/server/` and call pure transitions in `src/game/`.
3. Inject stores and ID factories through `createApp` so each test owns isolated state.
4. Validate content type, body shape, allowed values, cookie identifiers, and payload size.
5. Return the documented JSON error envelope without internal details.
6. Add API tests for status, response shape, state mutation, isolation, and malformed input.
7. Update API and operations documentation, then run `npm run check`.

## Persistence boundary

Implement new stores behind `get(sessionId)` and `set(sessionId, state)`. Address concurrency, migrations, retention, export, and deletion before selecting durable storage.
