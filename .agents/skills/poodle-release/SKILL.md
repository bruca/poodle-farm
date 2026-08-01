---
name: poodle-release
description: Prepare, package, verify, and hand off Poodle Farm releases using versioned containers, smoke checks, documentation, and rollback evidence. Use for version tags, release readiness, container publication, deployment preparation, or rollback planning.
---

# Poodle Release

## Workflow

1. Read `docs/requirements.md`, `docs/operations.md`, and all changes since the previous release.
2. Confirm version, scope, user-visible changes, configuration changes, and migration impact.
3. Run `npm ci`, `npm run check`, and `npm run test:e2e`.
4. Build the container, start it locally, and verify `/api/health`.
5. Tag immutable artifacts with the Git commit SHA and a reviewed semantic version.
6. Confirm the production environment is protected and the previous image is available for rollback.
7. Publish release notes with validation evidence and known limitations.

Never release from an unclean tree or bypass a failed required check.
