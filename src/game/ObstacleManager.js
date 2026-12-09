import { Obstacle } from "./Obstacle.js";
import {
  OBSTACLE_DIFFICULTIES,
  OBSTACLE_MOVEMENT_PATTERNS,
  OBSTACLE_TYPES
} from "./obstacleConfigs.js";
import { aabbIntersects, getAabb, getTrackWallContact } from "./collision.js";

function resolveMovementAxis(axis, tangent, normal) {
  if (axis === "horizontal") return { x: 1, y: 0 };
  if (axis === "vertical") return { x: 0, y: 1 };
  if (axis === "longitudinal") return tangent;
  if (axis === "lateral") return normal;
  if (axis && typeof axis === "object") return axis;
  if (axis !== undefined && axis !== null && axis !== "none") {
    throw new Error(`Unknown obstacle movement axis: ${axis}`);
  }
  return { x: 0, y: 0 };
}

export class ObstacleManager {
  constructor(track, config, assets = null) {
    if (!config || typeof config !== "object") {
      throw new TypeError("Obstacle manager requires a level obstacle configuration.");
    }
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
    this.timeScale = 1;
    this.patternClocks = new Map();
    this.previousObstacleContacts = new Set();

    (config.layout || []).forEach((definition) => {
      if (this.activeCount < this.maxActive) this.spawn(definition);
    });
  }

  get activeCount() {
    return this.obstacles.reduce((count, obstacle) => count + Number(obstacle.active), 0);
  }

  spawn(definition, progress) {
    if (!definition || typeof definition !== "object") {
      throw new TypeError("Obstacle spawn requires a configuration object.");
    }
    const type = OBSTACLE_TYPES[definition.type];
    if (!type) throw new Error(`Unknown obstacle type: ${definition.type}`);
    if (definition.pattern && !OBSTACLE_MOVEMENT_PATTERNS[definition.pattern]) {
      throw new Error(`Unknown obstacle movement pattern: ${definition.pattern}`);
    }
    const spawnProgress = progress ?? definition.progress;
    if (!Number.isFinite(spawnProgress)) {
      throw new TypeError("Obstacle spawn requires a finite track progress value.");
    }

    const index = Math.floor((((spawnProgress % 1) + 1) % 1) * this.track.length);
    const point = this.track.points[index];
    const previous = this.track.points[(index + this.track.length - 1) % this.track.length];
    const next = this.track.points[(index + 1) % this.track.length];
    const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
    const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
    const pattern = OBSTACLE_MOVEMENT_PATTERNS[definition.pattern] || {};
    const settings = { ...pattern, ...definition };
    const movementAxis = resolveMovementAxis(
      settings.movementAxis ?? type.movementAxis,
      { x: Math.cos(angle), y: Math.sin(angle) },
      normal
    );
    const movementBounds = settings.movementBounds ?? type.movementBounds ?? null;
    const movementPath = settings.movementPath ?? type.movementPath ?? null;
    const movementPhases = settings.movementPhases?.map((phase) => ({
      ...phase,
      speed: phase.speed === undefined ? undefined : phase.speed * this.speedMultiplier,
      rotationSpeed: phase.rotationSpeed === undefined
        ? undefined
        : phase.rotationSpeed * this.speedMultiplier,
      movementAxis: resolveMovementAxis(
        phase.movementAxis,
        { x: Math.cos(angle), y: Math.sin(angle) },
        normal
      )
    })) ?? null;
    const laneOffset = settings.laneOffset ?? 0;
    const usesPath = Boolean(movementPath);
    const usesAxisMotion = Boolean(movementBounds)
      && (movementAxis.x !== 0 || movementAxis.y !== 0);
    const origin = usesPath
      ? { x: point.x + normal.x * laneOffset, y: point.y + normal.y * laneOffset }
      : usesAxisMotion
        ? { x: point.x, y: point.y }
        : { x: point.x + normal.x * laneOffset, y: point.y + normal.y * laneOffset };
    const offset = usesAxisMotion && !usesPath ? laneOffset : 0;
    const obstacle = new Obstacle({
      id: this.nextId,
      type: settings.type,
      position: {
        x: origin.x + (usesAxisMotion && !usesPath ? movementAxis.x * offset : 0),
        y: origin.y + (usesAxisMotion && !usesPath ? movementAxis.y * offset : 0)
      },
      origin,
      width: settings.width ?? type.width,
      height: settings.height ?? type.height,
      speed: (settings.speed ?? type.speed ?? 0) * this.speedMultiplier,
      direction: settings.direction ?? 1,
      sprite: this.assets?.image(type.sprite) || null,
      angle: angle + (settings.angleOffset ?? type.angleOffset ?? 0),
      rotationSpeed: (settings.rotationSpeed ?? type.rotationSpeed ?? 0) * this.speedMultiplier,
      movementAxis,
      movementBounds,
      movementMode: settings.movementMode ?? (usesPath ? "path" : "bounce"),
      movementInterval: settings.movementInterval ?? 0,
      movementPath,
      phaseOffset: settings.phaseOffset ?? 0,
      syncGroup: settings.syncGroup ?? null,
      warningDuration: settings.warningDuration ?? type.warningDuration ?? 0,
      movementIndicator: settings.movementIndicator ?? false,
      offset,
      rotationDirection: settings.rotationDirection ?? settings.direction ?? 1,
      collisionHitbox: settings.collisionHitbox ?? type.collisionHitbox,
      movementPhases,
      bossBarrier: settings.bossBarrier ?? false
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

  setTimeScale(scale) {
    if (!Number.isFinite(scale)) {
      throw new TypeError("Obstacle time scale must be a finite number.");
    }
    this.timeScale = Math.max(0, Math.min(3, scale));
  }

  update(dt, playerProgress = 0) {
    const motionDelta = dt * this.timeScale;
    if (motionDelta === 0) return;

    this.elapsed += motionDelta;
    const groups = new Set(
      this.obstacles
        .filter((obstacle) => obstacle.active && obstacle.syncGroup)
        .map((obstacle) => obstacle.syncGroup)
    );
    groups.forEach((group) => {
      const members = this.obstacles.filter(
        (obstacle) => obstacle.active && obstacle.syncGroup === group
      );
      if (members.every((obstacle) => obstacle.warningRemaining <= 0)) {
        this.patternClocks.set(group, (this.patternClocks.get(group) || 0) + motionDelta);
      }
    });
    this.obstacles.forEach((obstacle) => {
      if (!obstacle.syncGroup) {
        obstacle.update(motionDelta);
        return;
      }
      obstacle.update(motionDelta, this.patternClocks.get(obstacle.syncGroup));
    });
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.active);

    if (this.activeCount >= this.maxActive || this.dynamicTypes.length === 0) {
      this.spawnTimer = this.spawnInterval;
      return;
    }

    this.spawnTimer -= motionDelta;
    if (this.spawnTimer <= 0) {
      this.spawnDynamic(playerProgress);
      this.spawnTimer = this.spawnInterval;
    }
  }

  spawnDynamic(playerProgress) {
    const type = this.dynamicTypes[this.spawnIndex % this.dynamicTypes.length];
    const lead = 0.12 + (this.spawnIndex % 3) * 0.07;
    const laneOffsets = [-18, 18, 0];
    const patterns = this.config.dynamicPatterns || [];
    const definition = {
      type,
      laneOffset: laneOffsets[this.spawnIndex % laneOffsets.length],
      direction: this.spawnIndex % 2 === 0 ? 1 : -1,
      pattern: patterns.length > 0 ? patterns[this.spawnIndex % patterns.length] : undefined
    };
    this.spawnIndex += 1;
    return this.spawn(definition, playerProgress + lead);
  }

  resolvePlayerCollision(car, track = this.track) {
    const playerBounds = getAabb(car);
    const contacts = [];
    const currentObstacleContacts = new Set();

    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      if (!aabbIntersects(playerBounds, getAabb(obstacle))) continue;
      currentObstacleContacts.add(obstacle.id);
      contacts.push(obstacle);
      if (!obstacle.bossBarrier) obstacle.deactivate();
    }

    const previousState = car.collisionState || { wall: false, obstacleIds: [] };
    const wallContact = getTrackWallContact(car, car.collisionHitbox, track);
    const wallEntered = Boolean(wallContact) && !previousState.wall;
    const newObstacleContacts = contacts.filter(
      (obstacle) => !this.previousObstacleContacts.has(obstacle.id)
    );
    car.collisionState = {
      wall: Boolean(wallContact),
      obstacleIds: [...currentObstacleContacts]
    };
    car.collisionEvents = [
      ...newObstacleContacts.map((obstacle) => ({ type: "obstacle", obstacleId: obstacle.id })),
      ...(wallEntered ? [{ type: "wall" }] : [])
    ];
    this.previousObstacleContacts = currentObstacleContacts;

    if (newObstacleContacts.length > 0 || wallEntered) {
      const impactScale = newObstacleContacts.length > 0 ? 0.28 : 0.5;
      car.speed *= impactScale;
      car.velocityX *= impactScale;
      car.velocityY *= impactScale;
      car.brakeGlow = 1;
    }

    if (wallContact) {
      const outwardSpeed = car.velocityX * wallContact.radialX
        + car.velocityY * wallContact.radialY;
      if (outwardSpeed > 0) {
        car.velocityX -= wallContact.radialX * outwardSpeed;
        car.velocityY -= wallContact.radialY * outwardSpeed;
      }
    }

    return car.collisionEvents;
  }

  render(renderer, frozen = false) {
    this.obstacles.forEach((obstacle) => renderer.drawObstacle(obstacle, frozen));
  }
}
