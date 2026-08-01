# Architecture

## Runtime

The Vite build can run behind Express or as a static GitHub Pages application.
The browser farm client probes the JSON API once. Express mode resolves an
anonymous session through the server store; a missing or unreachable API uses a
versioned browser localStorage save. Both paths delegate economic decisions to
the same pure functions in `src/game/`.

```text
public/ source --Vite/Babylon.js--> 3D canvas + semantic HTML HUD
                                            |
                    touch/click -> navigation grid -> animated agents
                                            |
                                  browser farm client
                                     /          \
                           Express JSON API   localStorage
                                  |               |
                            session store ---- farmLogic
```

## Boundaries

- `public/`: the only browser source tree. `game/farmScene.js` owns Babylon
  rendering and animation, while `game/navigation.mjs` owns testable pathfinding
  and actor-specific walkability. `game/farmClient.mjs` selects the remote or
  local persistence adapter.
- `src/game/`: deterministic rules, invariants, and state creation.
- `src/server/`: HTTP validation, cookies, errors, and state-store lifecycle.
- `src/content/`: immutable catalog data.
- `.build/client`: ignored intermediate Vite output.
- `dist/public`: compiled, self-hosted browser assets copied into the deployable
  server package.

Babylon and localStorage are presentation/persistence dependencies. They do not decide coin, crop, feed,
growth, breeding, manure, or selling outcomes. Farmer and dog coordinates and
drag gestures remain local to the browser; animal age, parentage, plot timers,
and inventories remain authoritative server state. The scene synchronizes
procedural models from that state and submits animal and plot identifiers back
through validated actions. Future rigged art can use optimized GLB assets
without changing the game-rule or HTTP boundaries.

The default server store is process-local and in memory. The static fallback is
origin-local browser storage and is not trusted, shared, or synchronized. A
future durable store must
implement the same `get(sessionId)` and `set(sessionId, state)` interface and
must address concurrent updates, migrations, retention, export, and deletion.

## Trust model

HTTP input, cookies, localStorage, issue content, branch names, model output,
and downloaded artifacts are untrusted. Validate them before they reach game
state, a shell, the filesystem, or a privileged GitHub job. Generated changes
are applied only as a patch, validated in a job without the model API key, and
opened for review.
