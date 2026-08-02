# Architecture

## Runtime

The Vite build runs behind Express or as a static GitHub Pages application. A
URL-selected game pack supplies the rules, resources, actions, systems, theme,
scene, and tutorial. Both server and browser-save paths delegate economic
decisions to the matching pure runtime in `src/game/`.

```text
game pack manifest ---> semantic HTML HUD + tutorial
         |                         |
         v                         v
shared world/input ---> Babylon renderer adapter ---> 3D canvas
         |                         |
         +-------- semantic action intents
                            |
                     browser game client
                        /          \
              Express game API   game-scoped localStorage
                        |          /
                        v         v
                 pure game runtime
```

## Boundaries

- `src/engine/gamePack.js`: validates and freezes the common manifest contract.
- `src/content/gamePacks.js`: selects systems, actions, resources, and themes
  for Poodle Farm and Poppy's Pizza.
- `public/game/engine/`: renderer-independent entity composition, direct point
  movement, and remote/local browser persistence selection.
- `public/`: the only browser source tree. `game/farmScene.js` owns farm
  rendering and animation, while `game/navigation.mjs` owns its testable grid
  pathfinding and actor-specific walkability. `game/pizzaScene.mjs` consumes
  generic station intents and composes restaurant entities through the shared
  world module.
- `src/game/`: deterministic rules, invariants, state creation, and the runtime
  registry used by generic API routes.
- `src/server/`: HTTP validation, cookies, errors, and state-store lifecycle.
- `src/content/`: immutable pack and animal catalog data.
- `.build/client`: ignored intermediate Vite output.
- `dist/public`: compiled, self-hosted browser assets copied into the deployable
  server package.

Babylon and localStorage are presentation and persistence dependencies. They do
not decide coins, recipes, crop growth, breeding, service, upgrades, or worker
outcomes. Actor coordinates, cameras, gestures, carry-stack meshes, and
animations remain local to the browser. Authoritative resources, timers,
animals, customers, and upgrades stay in serializable game state.

The default server store is process-local and in memory. Generic store keys
combine the anonymous session id with the validated game id, so one game cannot
read or mutate another pack. The static fallback is origin-local browser
storage and is not trusted, shared, or synchronized. A future durable store
must implement the same `get(sessionId)` and `set(sessionId, state)` interface
and address concurrency, migrations, retention, export, and deletion.

## Adding a game pack

1. Define and register an immutable manifest.
2. Implement pure `createState`, `advanceState`, and `applyAction` functions.
3. Validate the pack's exact HTTP action shapes in the runtime registry.
4. Build a scene adapter that emits semantic intents instead of editing rules.
5. Use the shared browser client with a unique storage key and schema version.
6. Add rule, API, local fallback, keyboard/touch, viewport, and accessibility
   tests. Engine modules must remain free of pack-specific resource names.

## Trust model

HTTP input, cookies, localStorage, issue content, branch names, model output,
and downloaded artifacts are untrusted. Validate them before they reach game
state, a shell, the filesystem, or a privileged GitHub job. Generated changes
are applied only as a patch, validated in a job without the model API key, and
opened for review.
