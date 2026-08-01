# Operations

## Configuration

- `PORT`: HTTP port; defaults to `3000`.
- `NODE_ENV`: set to `production` to mark the session cookie secure.
- `OPENAI_API_KEY`: required only by issue-to-PR generation.
- `OPENAI_MODEL`: generation model; defaults to `gpt-5.6`.
- `OPENAI_REASONING_EFFORT`: defaults to `medium`.
- `OPENAI_BASE_URL`: defaults to `https://api.openai.com/v1`.

## Deployment

Build the portable image with `docker build -t poodle-farm .`. Run it with a
read-only root filesystem when the platform supports it; the application does
not require persistent disk in v0.1. Verify `/api/health` after rollout.

The release workflow publishes version tags to GitHub Container Registry. Set
the repository package visibility deliberately and protect the `production`
GitHub environment before the first release.

## Repository settings

Require the CI and browser checks on `main`, require one approving review,
dismiss stale approvals, prevent force pushes, enable secret scanning and push
protection, and restrict creation of the `agent-approved` label to maintainers.

## Incident and rollback

Stop or roll back the container if health checks fail or error rates rise. Each
image is tagged with the immutable commit SHA; redeploy the last known-good SHA
to roll back. Because v0.1 state is in memory, a restart resets farms and should
be communicated to testers.
