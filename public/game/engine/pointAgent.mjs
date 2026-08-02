export function createPointAgent(options) {
  const position = options.position;
  const speed = options.speed || 4;
  const boundary = options.boundary || {
    maximumX: Infinity,
    maximumZ: Infinity,
    minimumX: -Infinity,
    minimumZ: -Infinity,
  };
  let target = null;

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  return Object.freeze({
    moveTo(destination) {
      target = {
        x: clamp(destination.x, boundary.minimumX, boundary.maximumX),
        z: clamp(destination.z, boundary.minimumZ, boundary.maximumZ),
      };
      options.onStart?.(target);
    },
    stop() {
      target = null;
    },
    update(deltaSeconds) {
      if (!target) return false;
      const offsetX = target.x - position.x;
      const offsetZ = target.z - position.z;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance <= 0.04) {
        position.x = target.x;
        position.z = target.z;
        const arrived = target;
        target = null;
        options.onArrive?.(arrived);
        return false;
      }
      const step = Math.min(distance, speed * deltaSeconds);
      position.x += (offsetX / distance) * step;
      position.z += (offsetZ / distance) * step;
      options.onMove?.({ x: position.x, z: position.z });
      return true;
    },
    get target() {
      return target && { ...target };
    },
  });
}
