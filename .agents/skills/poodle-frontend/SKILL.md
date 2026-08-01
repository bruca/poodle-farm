---
name: poodle-frontend
description: Build and refine the Poodle Farm browser UI, responsive CSS, touch and keyboard interactions, loading and error states, semantic HTML, and accessibility. Use for work under public, browser-facing behavior, or mobile and desktop usability fixes.
---

# Poodle Frontend

## Workflow

1. Treat `public/` as the browser source of truth; do not create a second client copy.
2. Read `docs/requirements.md` and `docs/api.md` before changing network behavior.
3. Render external or state-derived strings with `textContent`, not HTML interpolation.
4. Provide loading, busy, success, and error feedback without allowing duplicate requests.
5. Preserve touch targets, visible focus, keyboard operation, browser zoom, narrow-screen layout, and reduced-motion behavior.
6. Add or update Playwright coverage for the affected user flow and viewport.
7. Run `npm run check` and `npm run test:e2e`.

## Review checklist

- Test at 320px width and a desktop viewport.
- Check screen-reader labels and live updates.
- Check offline and non-2xx API behavior.
- Avoid color-only state indicators and unsafe DOM sinks.
