---
name: poodle-devops
description: Maintain Poodle Farm GitHub Actions, dependency automation, CI checks, container builds, release workflows, branch protections, and repository health. Use for changes under .github, Docker and operations files, package scripts, or issue-to-PR automation.
---

# Poodle DevOps

## Workflow

1. Read `SECURITY.md` and `docs/operations.md` before changing privileged automation.
2. Pin the Node major version, use `npm ci`, set timeouts and concurrency, and declare minimal permissions.
3. Pass untrusted GitHub context through environment values or files; never interpolate it into shell source.
4. Keep generation secrets out of jobs that can push. Transfer only a bounded patch artifact between generation and validation jobs.
5. Fail visibly on checkout, test, apply, commit, push, and PR errors.
6. Validate generated changes before granting write permissions and never auto-merge them.
7. Run workflow validation and document any required repository setting.

## Required gates

Preserve formatting, lint, unit/API coverage, skill validation, workflow validation, browser tests, dependency audit, container build, and health smoke checks.
