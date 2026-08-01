# Security Policy

## Supported versions

Poodle Farm is a pre-release prototype. Security fixes are applied to the
latest commit on `main`; older commits and generated preview images are not
supported.

## Report a vulnerability

Do not open a public issue for a suspected vulnerability. Use GitHub's private
security advisory flow for this repository. Include affected files, impact,
reproduction steps, and any suggested mitigation.

Maintainers should acknowledge a report within three business days and provide
an initial severity assessment within seven business days. Public disclosure
should wait until a fix is available.

## Secrets

- Never commit `.env` files, API keys, GitHub tokens, or production data.
- Store automation credentials in GitHub Actions secrets.
- Treat issue, pull-request, branch, and model output content as untrusted.
- Use protected GitHub environments for package publishing or deployment.
