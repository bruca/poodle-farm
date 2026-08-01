# Poodle Farm

A responsive HTML5 farm-breeding game prototype with a Node.js backend.

## Requirements

- Node.js 24
- npm 11 or newer
- A current Chrome, Firefox, Safari, or Edge browser

## Run locally

```bash
npm ci
npm start
```

Open <http://localhost:3000>. Each browser receives an anonymous farm session.
The v0.1 store is in memory, so farms reset when the server restarts.

## Development

```bash
npm run check
npm run test:e2e
```

Install the Playwright browser once before the first end-to-end run:

```bash
npx playwright install chromium
```

Useful commands:

- `npm test` runs unit and API tests.
- `npm run test:coverage` enforces coverage thresholds.
- `npm run lint` and `npm run format:check` validate source style.
- `npm run build` creates a deployable `dist/` directory.
- `npm run validate:skills` validates project Codex skills.
- `npm run validate:workflows` performs structural workflow checks.
- `bash scripts/run-actionlint.sh` downloads a checksum-pinned actionlint binary and performs full GitHub Actions validation.

## Game loop

1. Spend 10 coins to plant three crops.
2. Process one crop into two feed.
3. Spend one feed to breed a hybrid when two animals are present.
4. Sell a non-foundation creature for 40 coins.

## Repository guide

- `public/` contains the browser application and is the frontend source of truth.
- `src/game/` contains pure gameplay rules.
- `src/server/` contains HTTP and session-state concerns.
- `src/content/` contains the animal catalog.
- `test/` contains unit, API, automation, and browser tests.
- `.agents/skills/` contains discoverable project skills for Codex.
- `docs/` contains requirements, architecture, API, and operations guidance.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and
[docs/requirements.md](docs/requirements.md) for the v0.1 acceptance criteria.
