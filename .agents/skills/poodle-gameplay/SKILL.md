---
name: poodle-gameplay
description: Implement, balance, and test Poodle Farm mechanics including planting, feed processing, breeding, selling, resources, progression, and game-state invariants. Use for changes in src/game or any request that changes costs, rewards, eligibility, or state transitions.
---

# Poodle Gameplay

## Workflow

1. Read the functional rules in `docs/requirements.md` and current tests.
2. Express the mechanic as a deterministic transition in `src/game/farmLogic.js`.
3. Reject unmet preconditions with a stable `GameRuleError` code; never encode a failed action as a successful log entry.
4. Clone input state and inject random IDs or time when tests need deterministic output.
5. Test exact resource deltas, success, every failure path, input immutability, and log bounds.
6. Update requirements when balancing or progression changes.
7. Run `npm run check`.

## Invariants

- Never allow negative resources.
- Preserve at least two foundation animals.
- Keep player state JSON-serializable.
- Keep HTTP status and UI behavior out of game logic.
