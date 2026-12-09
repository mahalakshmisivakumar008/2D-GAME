import { Obstacle } from "./Obstacle.js";
import { OBSTACLE_DIFFICULTIES, OBSTACLE_TYPES } from "./obstacleConfigs.js";

export class ObstacleManager {
  constructor(track, config, assets = null) {
    this.track = track;
    this.assets = assets;
    this.config = config;
    this.difficulty = OBSTACLE_DIFFICULTIES[config.difficulty];
    if (!this.difficulty) {
      throw new Error(`Unknown obstacle difficulty: ${config.difficulty}`);
    }
    this.maxActive = config.maxActive ?? this.difficulty.maxActive;
    this.spawnInterval = config.spawnInterval ?? this.difficulty.spawnInterval;
    this.speedMultiplier = config.speedMultiplier ?? this.difficulty.speedMultiplier;
    this.dynamicTypes = config.dynamicTypes || [];
    this.obstacles = [];
    this.elapsed = 0;
    this.spawnTimer = this.spawnInterval;
    this.spawnIndex = 0;
    this.nextId = 1;

    (config.layout || []).forEach((definition) => {
      if (this.activeCount < this.maxActive) this.spawn(definition);
    });
  }

  get activeCount() {
    return this.obstacles.reduce((count, obstacle) => count + Number(obstacle.active), 0);
  }

  spawn(definition, progress = definition.progress) {
    const type = OBSTACLE_TYPES[definition.type];
    if (!type) throw new Error(`Unknown obstacle type: ${definition.type}`);

    const index = Math.floor((((progress % 1) + 1) % 1) * this.track.length);
    const point = this.track.points[index];
    const previous = this.track.points[(index + this.track.length - 1) % this.track.length];
    const next = this.track.points[(index + 1) % this.track.length];
    const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
    const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
    const movementAxis = type.movementAxis === "lateral" ? normal : { x: 0, y: 0 };
    const laneOffset = definition.laneOffset ?? 0;
    const origin = type.movementBounds
      ? { x: point.x, y: point.y }
      : { x: point.x + normal.x * laneOffset, y: point.y + normal.y * laneOffset };
    const offset = type.movementBounds ? laneOffset : 0;
    const obstacle = new Obstacle({
      id: this.nextId,
      type: definition.type,
      position: {
        x: origin.x + movementAxis.x * offset,
        y: origin.y + movementAxis.y * offset
      },
      origin,
      width: definition.width ?? type.width,
      height: definition.height ?? type.height,
      speed: (definition.speed ?? type.speed ?? 0) * this.speedMultiplier,
      direction: definition.direction ?? 1,
      sprite: this.assets?.image(type.sprite) || null,
      angle: angle + (definition.angleOffset ?? type.angleOffset ?? 0),
      rotationSpeed: (definition.rotationSpeed ?? type.rotationSpeed ?? 0) * this.speedMultiplier,
      movementAxis,
      movementBounds: definition.movementBounds ?? type.movementBounds ?? null,
      offset
    });
    this.nextId += 1;
    this.obstacles.push(obstacle);
    return obstacle;
  }

  remove(obstacleOrId) {
    const obstacle = typeof obstacleOrId === "number"
      ? this.obstacles.find((item) => item.id === obstacleOrId)
      : obstacleOrId;
    obstacle?.deactivate();
  }

  clear() {
    this.obstacles.forEach((obstacle) => obstacle.deactivate());
    this.obstacles.length = 0;
  }

  update(dt, playerProgress = 0) {
    this.elapsed += dt;
    this.obstacles.forEach((obstacle) => obstacle.update(dt));
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.active);

    if (this.activeCount >= this.maxActive || this.dynamicTypes.length === 0) {
      this.spawnTimer = this.spawnInterval;
      return;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnDynamic(playerProgress);
      this.spawnTimer = this.spawnInterval;
    }
  }

  spawnDynamic(playerProgress) {
    const type = this.dynamicTypes[this.spawnIndex % this.dynamicTypes.length];
    const lead = 0.12 + (this.spawnIndex % 3) * 0.07;
    const laneOffsets = [-18, 18, 0];
    const definition = {
      type,
      laneOffset: laneOffsets[this.spawnIndex % laneOffsets.length],
      direction: this.spawnIndex % 2 === 0 ? 1 : -1
    };
    this.spawnIndex += 1;
    return this.spawn(definition, playerProgress + lead);
  }

  resolvePlayerCollision(car) {
    const radius = car.collisionRadius || 12;
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;

      const dx = car.x - obstacle.x;
      const dy = car.y - obstacle.y;
      const cos = Math.cos(obstacle.angle);
      const sin = Math.sin(obstacle.angle);
      const localX = dx * cos + dy * sin;
      const localY = -dx * sin + dy * cos;
      const nearestX = Math.max(-obstacle.width / 2, Math.min(localX, obstacle.width / 2));
      const nearestY = Math.max(-obstacle.height / 2, Math.min(localY, obstacle.height / 2));
      const collisionX = localX - nearestX;
      const collisionY = localY - nearestY;

      if (collisionX * collisionX + collisionY * collisionY > radius * radius) continue;
      obstacle.deactivate();
      car.speed *= 0.28;
      car.velocityX *= 0.28;
      car.velocityY *= 0.28;
      car.brakeGlow = 1;
      return obstacle;
    }
    return null;
  }

  render(renderer) {
    this.obstacles.forEach((obstacle) => renderer.drawObstacle(obstacle));
  }
}
