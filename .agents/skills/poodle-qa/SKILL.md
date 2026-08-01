---
name: poodle-qa
description: Verify Poodle Farm mechanics, APIs, browser flows, responsive layouts, accessibility, automation, and regressions. Use when reproducing a bug, validating a change, expanding tests, or preparing evidence for release on mobile and desktop.
---

# Poodle QA

## Workflow

1. Map the task to acceptance criteria in `docs/requirements.md`.
2. Reproduce the behavior before changing tests when investigating a regression.
3. Prefer the lowest stable layer: pure unit test, API test, then browser test.
4. Cover success, boundary, malformed-input, and recovery behavior.
5. Run `npm run check` and run `npm run test:e2e` for browser-facing work.
6. Record the exact command, environment, expected result, actual result, and reproducible failure steps.

## Browser matrix

Use Chromium in CI. Manually sample a current Firefox or Safari-compatible browser before releases, with at least 320px mobile and 1280px desktop viewports, keyboard-only navigation, zoom, and reduced motion.
