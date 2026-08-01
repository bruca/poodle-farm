# Architecture

## Runtime

The Express process serves the static browser application and a small JSON API.
The route layer resolves an anonymous session, reads or replaces state through a
store, and delegates all game decisions to pure functions in `src/game/`.

```text
Browser -> Express routes -> session store -> farmLogic
   |             |
   +-- public/   +-- src/content/animals.js
```

## Boundaries

- `public/`: presentation and network-state handling only.
- `src/game/`: deterministic rules, invariants, and state creation.
- `src/server/`: HTTP validation, cookies, errors, and state-store lifecycle.
- `src/content/`: immutable catalog data.

The default store is process-local and in memory. A future durable store must
implement the same `get(sessionId)` and `set(sessionId, state)` interface and
must address concurrent updates, migrations, retention, export, and deletion.

## Trust model

HTTP input, cookies, issue content, branch names, model output, and downloaded
artifacts are untrusted. Validate them before they reach game state, a shell,
the filesystem, or a privileged GitHub job. Generated changes are applied only
as a patch, validated in a job without the model API key, and opened for review.
