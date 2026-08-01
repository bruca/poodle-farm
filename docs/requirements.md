# Poodle Farm v0.1 requirements

## Product scope

Poodle Farm is a family-friendly, single-player browser prototype. A player can
plant crops, process feed, breed hybrids, sell non-foundation creatures, and
review the eight most recent farm events.

## Functional requirements

- A new farm starts with 140 coins, four crops, two feed, and two foundation
  poodles.
- Planting costs 10 coins and produces three crops. It is rejected when fewer
  than 10 coins are available.
- Processing consumes one crop and produces two feed. It is rejected when no
  crops are available.
- Breeding consumes one feed and requires at least two animals. It creates one
  uniquely identified rare hybrid.
- Selling requires more than two animals, removes the newest non-foundation
  creature, and adds 40 coins. Foundation animals cannot be sold.
- Unknown or malformed actions do not modify farm state.
- The farm log retains at most eight entries.
- Each browser session has an isolated farm.

## Quality requirements

- Support Node.js 24 and npm 11.
- Support the current and previous major versions of Chrome, Firefox, Safari,
  and Edge, including viewports from 320 CSS pixels wide.
- Provide keyboard, pointer, and touch access without disabling browser zoom.
- Meet WCAG 2.2 AA for core flows, subject to automated and manual verification.
- Return JSON for all API success and failure responses.
- Keep secrets out of source, logs, generated patches, and workflow artifacts.
- Require review before merging machine-generated changes.

## Storage and identity

Version 0.1 uses a random, HTTP-only, same-site session cookie and an in-memory
store. State is intentionally ephemeral and resets on server restart. Durable
accounts, cloud saves, synchronization, and data deletion workflows are outside
v0.1 and require a selected persistence provider and privacy review.

## Release acceptance

- `npm run check` passes.
- `npm run test:e2e` passes in Chromium.
- The container builds and `/api/health` passes a smoke check.
- Security-sensitive changes receive maintainer review.
- User-visible and operational changes are documented.
