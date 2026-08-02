const PACK_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FIELD_ID_PATTERN = /^[a-z][a-zA-Z0-9]*(?:-[a-z0-9]+)*$/;

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function requireUniqueIds(values, label) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError(`${label} must be a non-empty array.`);
  }
  const ids = values.map((value) =>
    typeof value === "string" ? value : value?.id,
  );
  if (ids.some((id) => !FIELD_ID_PATTERN.test(id || ""))) {
    throw new TypeError(`${label} must use stable JavaScript-safe ids.`);
  }
  if (new Set(ids).size !== ids.length) {
    throw new TypeError(`${label} ids must be unique.`);
  }
}

function defineGamePack(definition) {
  if (!definition || typeof definition !== "object") {
    throw new TypeError("A game pack definition is required.");
  }
  if (!PACK_ID_PATTERN.test(definition.id || "")) {
    throw new TypeError("Game pack id must use lowercase kebab-case.");
  }
  if (
    typeof definition.title !== "string" ||
    definition.title.trim().length === 0
  ) {
    throw new TypeError("Game pack title is required.");
  }
  requireUniqueIds(definition.resources, "Game pack resources");
  requireUniqueIds(definition.actions, "Game pack actions");
  requireUniqueIds(definition.systems, "Game pack systems");
  return deepFreeze(structuredClone(definition));
}

module.exports = { PACK_ID_PATTERN, defineGamePack };
