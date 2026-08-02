# Operations

## Configuration

- `PORT`: HTTP port; defaults to `3000`.
- `NODE_ENV`: set to `production` to mark the session cookie secure.
- `POODLE_WEB_PORT`: Vite development port; defaults to `3000`.
- `POODLE_API_PORT`: Express development port proxied by Vite; defaults to
  `3001`.
- `OPENAI_API_KEY`: required only by issue-to-PR generation.
- `OPENAI_MODEL`: generation model; defaults to `gpt-5.6`.
- `OPENAI_REASONING_EFFORT`: defaults to `medium`.
- `OPENAI_BASE_URL`: defaults to `https://api.openai.com/v1`.

## Deployment

`npm run dev` starts Vite and Express together for local development. `npm
start` creates a production build and serves it from `dist/`. The browser bundle
is self-hosted and does not load Babylon from a third-party CDN.

Build the portable image with `docker build -t poodle-farm .`. The build stage
compiles the 3D client before the runtime image installs production server
dependencies. Run it with a read-only root filesystem when the platform
supports it; the application does not require persistent disk in v0.1. Verify
`/api/health` and that the canvas reaches its ready state after rollout.

The release workflow publishes version tags to GitHub Container Registry. Set
the repository package visibility deliberately and protect the `production`
GitHub environment before the first release.

### GitHub Pages

The Pages workflow verifies the project and publishes `.build/client` whenever
`main` changes. In repository **Settings → Pages**, set the publishing source to
**GitHub Actions**. The Vite output uses relative URLs, so both user sites and
project sites work without a repository-specific base path.

When GitHub suggests starter workflow templates, do not create one: this
repository already has `.github/workflows/pages.yml`. A second generated Pages
workflow deploys source files instead of the compiled client and also breaks
the repository's workflow validation gate.

The build job has read-only Pages access so `configure-pages` can inspect that
setting. It deliberately does not use the action's automatic `enablement`
option because enabling a Pages site requires a separate privileged token;
configure the publishing source in repository settings instead, then rerun the
workflow.

GitHub Pages has no JSON API. The first missing state request automatically
selects localStorage mode, and the status message confirms that the selected
game is saved on the current device. Farm and pizza saves use separate keys.
Clearing browser site data resets both games. Do not describe this mode as an
account, cloud save, backup, or cross-device sync.

## Repository settings

Require the CI and browser checks on `main`, require one approving review,
dismiss stale approvals, prevent force pushes, enable secret scanning and push
protection, and restrict creation of the `agent-approved` label to maintainers.
Set Pages publishing to GitHub Actions and protect the `github-pages`
environment if deployments require approval.

### CodeQL availability

The CodeQL job is opt-in because GitHub rejects code-scanning uploads from a
private or internal repository that does not have GitHub Code Security enabled.
The ordinary CI workflow still runs dependency auditing and dependency review
without CodeQL.

To enable CodeQL, first enable **Settings → Advanced Security → Code
Security** for the repository. Then create the repository Actions variable
`POODLE_CODEQL_ENABLED` with the exact value `true` under **Settings → Secrets
and variables → Actions → Variables**. Do not set the variable when Code
Security is unavailable: the CodeQL failure should remain visible if the
repository is opted in but misconfigured.

## Incident and rollback

Stop or roll back the container if health checks fail or error rates rise. Each
image is tagged with the immutable commit SHA; redeploy the last known-good SHA
to roll back. Because v0.1 state is in memory, a restart resets farms and should
be communicated to testers.
