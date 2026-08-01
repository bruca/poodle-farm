# Contributing

## Workflow

1. Create a focused branch from `main`.
2. Add tests with behavior changes.
3. Run `npm run check` and, for UI changes, `npm run test:e2e`.
4. Update requirements or API documentation when behavior changes.
5. Open a pull request that links the issue and records manual checks.

Do not commit generated `dist/`, coverage, browser reports, dependencies, or
local environment files.

## Definition of done

- Acceptance criteria are satisfied.
- Gameplay rules remain in `src/game/`, not route or browser handlers.
- API failures use the documented JSON error format.
- Automated tests cover success and failure paths.
- Keyboard, touch, focus, narrow-screen, and reduced-motion behavior are
  considered for UI work.
- 3D changes preserve actor boundaries, avoid unnecessary engine-wide imports,
  and stay within the documented mobile bundle and rendering budgets.
- No secret or untrusted-input handling regression is introduced.
- Documentation describes any user-visible or operational change.

## Automated issue work

Creating or editing an issue never runs privileged automation. A maintainer
must apply the `agent-approved` label. The workflow generates a reviewable
patch, validates it in a separate job without the OpenAI secret, and opens a
pull request; it never merges automatically.
