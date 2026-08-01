---
name: poodle-security
description: Review and harden Poodle Farm code and automation for untrusted input, shell and prompt injection, unsafe HTML, secret exposure, excessive permissions, dependency risk, session isolation, and error leakage. Use for security reviews, workflow changes, new inputs, dependencies, storage, or incident remediation.
---

# Poodle Security

## Workflow

1. Identify data origins, trust changes, privileged operations, secrets, and externally visible outputs.
2. Trace issue text, HTTP input, cookies, model output, patches, branch data, and artifacts to every sink.
3. Prefer structured APIs and argument arrays over generated shell; validate paths and identifiers with allowlists.
4. Separate secret-bearing read jobs from token-bearing write jobs.
5. Check session isolation, resource bounds, safe error envelopes, DOM sinks, dependency changes, and generated artifacts.
6. Add a regression test for each fixed vulnerability when practical.
7. Report severity, evidence, exploit conditions, and the narrowest mitigation; implement only when the task requests changes.

## Stop conditions

Do not print or commit credentials. Do not execute untrusted model output. Do not weaken a security gate merely to make automation pass.
