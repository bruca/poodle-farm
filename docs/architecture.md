# Architecture

## Runtime

The Express process serves the Vite-built browser application and a small JSON
API. The route layer resolves an anonymous session, reads or replaces state
through a store, and delegates all economic game decisions to pure functions in
`src/game/`.

```text
public/ source --Vite/Babylon.js--> 3D canvas + semantic HTML HUD
                                            |
                    touch/click -> navigation grid -> animated agents
                                            |
                                      Express JSON API
                                            |
                                 session store -> farmLogic
```

## Boundaries

- `public/`: the only browser source tree. `game/farmScene.js` owns Babylon
  rendering and animation, while `game/navigation.mjs` owns testable pathfinding
  and actor-specific walkability.
- `src/game/`: deterministic rules, invariants, and state creation.
- `src/server/`: HTTP validation, cookies, errors, and state-store lifecycle.
- `src/content/`: immutable catalog data.
- `.build/client`: ignored intermediate Vite output.
- `dist/public`: compiled, self-hosted browser assets copied into the deployable
  server package.

Babylon is a presentation dependency. It does not decide coin, crop, feed,
growth, breeding, manure, or selling outcomes. Farmer and dog coordinates and
drag gestures remain local to the browser; animal age, parentage, plot timers,
and inventories remain authoritative server state. The scene synchronizes
procedural models from that state and submits animal and plot identifiers back
through validated actions. Future rigged art can use optimized GLB assets
without changing the game-rule or HTTP boundaries.

The default store is process-local and in memory. A future durable store must
implement the same `get(sessionId)` and `set(sessionId, state)` interface and
must address concurrent updates, migrations, retention, export, and deletion.

## Trust model

HTTP input, cookies, issue content, branch names, model output, and downloaded
artifacts are untrusted. Validate them before they reach game state, a shell,
the filesystem, or a privileged GitHub job. Generated changes are applied only
as a patch, validated in a job without the model API key, and opened for review.
