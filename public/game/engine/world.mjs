export function createWorld() {
  const entities = new Map();

  return Object.freeze({
    add(entity) {
      if (!entity || typeof entity.id !== "string" || !entity.id) {
        throw new TypeError("World entities require a string id.");
      }
      if (entities.has(entity.id)) {
        throw new TypeError(`World entity ${entity.id} already exists.`);
      }
      entities.set(entity.id, entity);
      return entity;
    },
    clear() {
      entities.clear();
    },
    get(id) {
      return entities.get(id);
    },
    query(...components) {
      return [...entities.values()].filter((entity) =>
        components.every((component) => Object.hasOwn(entity, component)),
      );
    },
    remove(id) {
      return entities.delete(id);
    },
    get size() {
      return entities.size;
    },
  });
}
