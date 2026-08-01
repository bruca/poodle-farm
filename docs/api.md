# HTTP API

All API responses use JSON. Error responses use:

```json
{
  "error": {
    "code": "machine_readable_code",
    "message": "Human-readable message."
  }
}
```

## `GET /api/health`

Returns `200` with process health and the game identifier. It does not expose
credentials or player data.

## `GET /api/farm/state`

Returns `200` with `{ "state": FarmState, "catalog": Animal[] }`. It creates an
anonymous farm and sets `poodle_session` when no valid session cookie exists.

## `POST /api/farm/actions`

Accepts one validated JSON object. Supported payloads are:

- `{ "action": "plant" }`
- `{ "action": "harvest", "plotId": "plot-1" }`
- `{ "action": "fertilize", "plotId": "plot-7" }`
- `{ "action": "process" }`
- `{ "action": "feed", "animalId": "poppy" }`
- `{ "action": "collectPoop" }`
- `{ "action": "buy", "breedId": "apricot-poodle" }`
- `{ "action": "breed", "parentIds": ["poppy", "another-id"] }`
- `{ "action": "sell", "animalId": "grown-poodle-id" }`

Unknown properties, malformed identifiers, and invalid parent arrays are
rejected before reaching game logic.

- `200`: action applied; returns updated `state` and `catalog`.
- `400`: missing, malformed, or unsupported action.
- `409`: valid action cannot be performed with current resources.
- `415`: request body is not JSON.
- `500`: unexpected error; no internal details are returned.

API routes that do not exist return a JSON `404`; browser routes return the
application shell.

Farmer coordinates, camera position, animation state, drag state, and poodle
wander targets are local presentation state. Poodle age, breed, parentage, crop
plot timers, loose poop, and manure inventory are session farm state.

## Static hosting fallback

The browser first requests `api/farm/state` relative to the deployed page. A
missing endpoint (`404` or `405`) or a network failure selects local mode for
the current page session. Local actions reuse `src/game/farmLogic.js` and save a
validated, versioned state record in localStorage. Other HTTP errors remain
visible so a temporary server incident cannot silently replace a remote farm.
