# Agent workflow for Poodle Farm

## Goals

- Build a responsive HTML5 game for mobile and desktop.
- Keep gameplay, server, content, and browser concerns separate.
- Keep changes small, testable, accessible, and safe to review.

## Source-of-truth paths

- Browser UI: `public/`
- Gameplay rules: `src/game/`
- HTTP/session state: `src/server/`
- Content: `src/content/`
- Tests: `test/`
- Requirements and contracts: `docs/`

Do not recreate `src/client/app.js`; `public/app.js` is the only browser entry.

## Required workflow

1. Read `docs/requirements.md` and the relevant API or architecture section.
2. Use the matching project skill under `.agents/skills/` when available.
3. Implement the smallest coherent change.
4. Add or update tests.
5. Run `npm run check`; also run `npm run test:e2e` for user-facing changes.
6. Update documentation when behavior, configuration, or operations change.

## Engineering rules

- Use Node.js 24 and npm 11 or newer.
- Use `npm ci` in automation.
- Keep gameplay logic pure and inject nondeterministic values in tests.
- Create server state through a store; never add process-global player state.
- Validate untrusted input and return predictable JSON errors.
- Never interpolate issue or pull-request content directly into a shell script.
- Never commit secrets or generated artifacts.

## Agent pipeline

1. Content: define catalog data and family-friendly copy.
2. Gameplay: implement and test mechanics and invariants.
3. Backend: expose validated APIs and state-store behavior.
4. Frontend: implement accessible, responsive interactions.
5. Security: review trust boundaries, secrets, and dependencies.
6. DevOps: maintain CI and deployment automation.
7. QA: verify automated and manual user flows.
8. Release: document, package, smoke-test, and hand off the release.
