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

Accepts exactly one JSON object with an `action` property. Supported values are
`plant`, `process`, `breed`, and `sell`.

- `200`: action applied; returns updated `state` and `catalog`.
- `400`: missing, malformed, or unsupported action.
- `409`: valid action cannot be performed with current resources.
- `415`: request body is not JSON.
- `500`: unexpected error; no internal details are returned.

API routes that do not exist return a JSON `404`; browser routes return the
application shell.
