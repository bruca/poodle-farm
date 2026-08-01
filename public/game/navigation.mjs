const DIRECTIONS = Object.freeze([
  Object.freeze({ x: 1, z: 0, cost: 1 }),
  Object.freeze({ x: -1, z: 0, cost: 1 }),
  Object.freeze({ x: 0, z: 1, cost: 1 }),
  Object.freeze({ x: 0, z: -1, cost: 1 }),
  Object.freeze({ x: 1, z: 1, cost: Math.SQRT2 }),
  Object.freeze({ x: 1, z: -1, cost: Math.SQRT2 }),
  Object.freeze({ x: -1, z: 1, cost: Math.SQRT2 }),
  Object.freeze({ x: -1, z: -1, cost: Math.SQRT2 }),
]);

export const FARM_BOUNDS = Object.freeze({
  minX: -11,
  maxX: 11,
  minZ: -8,
  maxZ: 8,
});

export const DOG_ROAM_REGION = Object.freeze({
  minX: -6,
  maxX: 2.5,
  minZ: -4.5,
  maxZ: 4.5,
});

export const FARM_OBSTACLES = Object.freeze([
  // Farmhouse, pond, market stand, and feed mill.
  Object.freeze({ minX: -10.3, maxX: -6.2, minZ: 2.4, maxZ: 7.4 }),
  Object.freeze({ minX: -10.2, maxX: -6.6, minZ: -6.5, maxZ: -3.4 }),
  Object.freeze({ minX: -5.3, maxX: -2.4, minZ: 4.5, maxZ: 7.5 }),
  Object.freeze({ minX: -1.3, maxX: 1.5, minZ: 4.9, maxZ: 7.4 }),

  // Garden perimeter. The west fence has a player-sized gate at z=0.
  Object.freeze({ minX: 3.6, maxX: 4.2, minZ: -5.6, maxZ: -1.1 }),
  Object.freeze({ minX: 3.6, maxX: 4.2, minZ: 1.1, maxZ: 5.6 }),
  Object.freeze({ minX: 3.6, maxX: 10.8, minZ: -5.6, maxZ: -5 }),
  Object.freeze({ minX: 3.6, maxX: 10.8, minZ: 5, maxZ: 5.6 }),
  Object.freeze({ minX: 10.2, maxX: 10.8, minZ: -5.6, maxZ: 5.6 }),

  // Crop beds leave walkable rows between them.
  Object.freeze({ minX: 5, maxX: 6.1, minZ: -4.2, maxZ: 4.2 }),
  Object.freeze({ minX: 7, maxX: 8.1, minZ: -4.2, maxZ: 4.2 }),
  Object.freeze({ minX: 9, maxX: 10.1, minZ: -4.2, maxZ: 4.2 }),

  // Dogs remain outside the complete fenced garden, including its gate.
  Object.freeze({
    minX: 3.35,
    maxX: 11,
    minZ: -5.8,
    maxZ: 5.8,
    profiles: Object.freeze(["dog"]),
  }),
]);

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function cellKey(cell) {
  return `${cell.x}:${cell.z}`;
}

function cellDistance(first, second) {
  return Math.hypot(first.x - second.x, first.z - second.z);
}

function appliesToProfile(obstacle, profile) {
  return !obstacle.profiles || obstacle.profiles.includes(profile);
}

export class NavigationGrid {
  constructor({ bounds, cellSize = 0.5, obstacles = [] }) {
    if (!bounds || cellSize <= 0) {
      throw new TypeError(
        "Navigation bounds and a positive cell size are required.",
      );
    }
    this.bounds = Object.freeze({ ...bounds });
    this.cellSize = cellSize;
    this.obstacles = Object.freeze([...obstacles]);
    this.columns = Math.floor((bounds.maxX - bounds.minX) / cellSize) + 1;
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / cellSize) + 1;
  }

  worldToCell(point) {
    return {
      x: clamp(
        Math.round((point.x - this.bounds.minX) / this.cellSize),
        0,
        this.columns - 1,
      ),
      z: clamp(
        Math.round((point.z - this.bounds.minZ) / this.cellSize),
        0,
        this.rows - 1,
      ),
    };
  }

  cellToWorld(cell) {
    return {
      x: this.bounds.minX + cell.x * this.cellSize,
      z: this.bounds.minZ + cell.z * this.cellSize,
    };
  }

  isWalkableCell(cell, profile = "player") {
    if (
      cell.x < 0 ||
      cell.x >= this.columns ||
      cell.z < 0 ||
      cell.z >= this.rows
    ) {
      return false;
    }

    const point = this.cellToWorld(cell);
    return !this.obstacles.some(
      (obstacle) =>
        appliesToProfile(obstacle, profile) &&
        point.x >= obstacle.minX &&
        point.x <= obstacle.maxX &&
        point.z >= obstacle.minZ &&
        point.z <= obstacle.maxZ,
    );
  }

  isWalkable(point, profile = "player") {
    const inBounds =
      point.x >= this.bounds.minX &&
      point.x <= this.bounds.maxX &&
      point.z >= this.bounds.minZ &&
      point.z <= this.bounds.maxZ;
    return inBounds && this.isWalkableCell(this.worldToCell(point), profile);
  }

  closestWalkableCell(point, profile = "player") {
    const desired = this.worldToCell(point);
    if (this.isWalkableCell(desired, profile)) return desired;

    const maximumRadius = Math.max(this.columns, this.rows);
    for (let radius = 1; radius <= maximumRadius; radius += 1) {
      const candidates = [];
      for (let offset = -radius; offset <= radius; offset += 1) {
        candidates.push(
          { x: desired.x + offset, z: desired.z - radius },
          { x: desired.x + offset, z: desired.z + radius },
          { x: desired.x - radius, z: desired.z + offset },
          { x: desired.x + radius, z: desired.z + offset },
        );
      }
      candidates.sort((first, second) => {
        const firstWorld = this.cellToWorld(first);
        const secondWorld = this.cellToWorld(second);
        return (
          Math.hypot(firstWorld.x - point.x, firstWorld.z - point.z) -
          Math.hypot(secondWorld.x - point.x, secondWorld.z - point.z)
        );
      });
      const match = candidates.find((cell) =>
        this.isWalkableCell(cell, profile),
      );
      if (match) return match;
    }
    throw new Error(`No walkable ${profile} position exists in the grid.`);
  }

  closestWalkable(point, profile = "player") {
    return this.cellToWorld(this.closestWalkableCell(point, profile));
  }

  neighbors(cell, profile) {
    return DIRECTIONS.flatMap((direction) => {
      const neighbor = { x: cell.x + direction.x, z: cell.z + direction.z };
      if (!this.isWalkableCell(neighbor, profile)) return [];

      if (direction.x !== 0 && direction.z !== 0) {
        const horizontal = { x: cell.x + direction.x, z: cell.z };
        const vertical = { x: cell.x, z: cell.z + direction.z };
        if (
          !this.isWalkableCell(horizontal, profile) ||
          !this.isWalkableCell(vertical, profile)
        ) {
          return [];
        }
      }
      return [{ cell: neighbor, cost: direction.cost }];
    });
  }

  findPath(start, destination, profile = "player") {
    const startCell = this.closestWalkableCell(start, profile);
    const destinationCell = this.closestWalkableCell(destination, profile);
    const destinationKey = cellKey(destinationCell);
    const open = new Map([[cellKey(startCell), startCell]]);
    const cameFrom = new Map();
    const costs = new Map([[cellKey(startCell), 0]]);

    while (open.size > 0) {
      let currentKey;
      let current;
      let lowestScore = Number.POSITIVE_INFINITY;
      for (const [key, candidate] of open) {
        const score = costs.get(key) + cellDistance(candidate, destinationCell);
        if (score < lowestScore) {
          currentKey = key;
          current = candidate;
          lowestScore = score;
        }
      }

      if (currentKey === destinationKey) {
        const cells = [current];
        while (cameFrom.has(cellKey(cells[0]))) {
          cells.unshift(cameFrom.get(cellKey(cells[0])));
        }
        return this.#removeCollinearCells(cells).map((cell) =>
          this.cellToWorld(cell),
        );
      }

      open.delete(currentKey);
      for (const neighbor of this.neighbors(current, profile)) {
        const neighborKey = cellKey(neighbor.cell);
        const nextCost = costs.get(currentKey) + neighbor.cost;
        if (nextCost < (costs.get(neighborKey) ?? Number.POSITIVE_INFINITY)) {
          cameFrom.set(neighborKey, current);
          costs.set(neighborKey, nextCost);
          open.set(neighborKey, neighbor.cell);
        }
      }
    }

    return [this.cellToWorld(startCell)];
  }

  randomWalkablePoint(
    profile = "player",
    region = this.bounds,
    random = Math.random,
  ) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const point = {
        x: region.minX + random() * (region.maxX - region.minX),
        z: region.minZ + random() * (region.maxZ - region.minZ),
      };
      if (this.isWalkable(point, profile))
        return this.closestWalkable(point, profile);
    }
    return this.closestWalkable(
      {
        x: (region.minX + region.maxX) / 2,
        z: (region.minZ + region.maxZ) / 2,
      },
      profile,
    );
  }

  #removeCollinearCells(cells) {
    if (cells.length < 3) return cells;
    const simplified = [cells[0]];
    let previousDirection = {
      x: cells[1].x - cells[0].x,
      z: cells[1].z - cells[0].z,
    };
    for (let index = 1; index < cells.length - 1; index += 1) {
      const direction = {
        x: cells[index + 1].x - cells[index].x,
        z: cells[index + 1].z - cells[index].z,
      };
      if (
        direction.x !== previousDirection.x ||
        direction.z !== previousDirection.z
      ) {
        simplified.push(cells[index]);
        previousDirection = direction;
      }
    }
    simplified.push(cells.at(-1));
    return simplified;
  }
}

export function createFarmNavigator() {
  return new NavigationGrid({
    bounds: FARM_BOUNDS,
    cellSize: 0.5,
    obstacles: FARM_OBSTACLES,
  });
}
