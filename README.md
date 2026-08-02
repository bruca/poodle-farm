# Poodle Games

A responsive 3D HTML5 game platform with two playable packs: the original
Poodle Farm and the fast stock-cook-serve-upgrade loop in Poppy's Pizza. Both
use Babylon.js, pure JavaScript rules, a Node.js API, and an automatic
localStorage fallback for static hosting.

## Requirements

- Node.js 24
- npm 11 or newer
- A current Chrome, Firefox, Safari, or Edge browser

## Run locally

```bash
npm ci
npm start
```

Open <http://localhost:3000>. Use the top-left game selector, or open the pizza
pack directly at <http://localhost:3000/?game=pizza-shop>. Each browser receives
an anonymous session with isolated state for every game. The server store is in
memory, so games reset when the server restarts.

For live client development, run `npm run dev`. Vite serves the Babylon scene
on port 3000 and proxies API requests to Express on port 3001.

## Host free on GitHub Pages

The same frontend automatically uses game-scoped localStorage when its API does
not exist. In the repository's **Settings → Pages**, choose **GitHub Actions** as
the publishing source, then run the **Deploy GitHub Pages** workflow or push to
`main`. The farm is saved only in that browser on that GitHub Pages origin;
clearing site data removes it, and it does not synchronize across devices.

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
- `npm run build:client` builds only the browser application.
- `npm run validate:skills` validates project Codex skills.
- `npm run validate:workflows` performs structural workflow checks.
- `bash scripts/run-actionlint.sh` downloads a checksum-pinned actionlint binary and performs full GitHub Actions validation.

## Poodle Farm loop

1. Tap or click the meadow to walk around the isometric farm.
2. Tap ripe corn to harvest it; the plant disappears until its plot is replanted.
3. Spend 10 coins to drop up to three new plants, then wait for them to grow.
4. Make feed from a ripe plant, removing it and creating two feed portions.
5. Feed tiny Poppy to grow her by three months, watch her eat before doing a
   two-leg jumping dance, and collect her occasional poop. Unfed poodles
   eventually sleep and become visibly angry when they are super hungry.
6. Collect poop for one manure and 5 coins, then use the manure on growing corn
   to reduce the remaining growth time.
7. Select Apricot, White, or Chocolate newborns in the puppy market, then grow
   two different breeds to one year and drag them together for a random litter.
8. Select and sell a grown poodle for its higher adult value, then use those
   coins to welcome another tiny market puppy.

## Poppy's Pizza loop

1. Walk to the pantry and collect matched dough, tomato, and cheese sets.
2. Make pizzas at the blue preparation counter and carry the stack to the oven.
3. Bake, serve waiting guests, and collect the cash from the register.
4. Upgrade pantry capacity, oven speed/capacity, and menu value.
5. Hire chefs to automate preparation and baking while you serve customers.

Pizza School teaches this entire loop through six large actions. Clicking a 3D
station and using the semantic action dock produce the same game intents.

## Repository guide

- `public/` contains the Babylon scenes, shared browser engine, HTML HUD, and
  styles and is the frontend source of truth.
- `src/engine/` contains the reusable game-pack contract.
- `src/game/` contains pure gameplay rules and the registered runtime map.
- `src/server/` contains HTTP and session-state concerns.
- `src/content/` contains game manifests and the animal catalog.
- `test/` contains unit, API, automation, and browser tests.
- `.agents/skills/` contains discoverable project skills for Codex.
- `docs/` contains requirements, architecture, API, and operations guidance.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and
[docs/requirements.md](docs/requirements.md) for the v0.1 acceptance criteria.
