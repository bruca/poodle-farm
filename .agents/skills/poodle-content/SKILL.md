---
name: poodle-content
description: Create and revise Poodle Farm animal catalog entries, hybrids, names, moods, event copy, lore, and other family-friendly game content. Use for content work in src/content, user-facing farm text, or proposals that add creatures and story flavor without changing mechanics.
---

# Poodle Content

## Workflow

1. Read `docs/requirements.md` and the relevant data in `src/content/`.
2. Preserve existing identifiers and object shapes unless the task explicitly changes the schema.
3. Keep names distinct, concise, whimsical, and suitable for all ages.
4. Separate flavor from mechanics: request the gameplay workflow when content changes prices, rarity behavior, or progression.
5. Add schema or snapshot tests when content is consumed programmatically.
6. Run `npm run check` and describe the player-visible addition.

## Guardrails

- Avoid frightening, sexual, discriminatory, gambling-like, or real-money language.
- Do not duplicate the starting animals maintained by `createFarmState` without updating the requirement and tests.
- Do not use user-supplied text as HTML.
