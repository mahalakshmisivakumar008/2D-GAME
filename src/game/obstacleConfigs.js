export const OBSTACLE_TYPES = {
  roadBlocker: {
    sprite: "obstacleRoadBlocker",
    width: 62,
    height: 18,
    collisionHitbox: { width: 56, height: 14 },
    angleOffset: Math.PI / 2,
    warningDuration: 0.65
  },
  trafficBarrier: {
    sprite: "obstacleTrafficBarrier",
    width: 58,
    height: 16,
    collisionHitbox: { width: 52, height: 12 },
    angleOffset: Math.PI / 2,
    warningDuration: 0.65
  },
  slidingObstacle: {
    sprite: "obstacleSliding",
    width: 24,
    height: 24,
    collisionHitbox: { width: 20, height: 20 },
    speed: 26,
    movementBounds: { min: -22, max: 22 },
    movementAxis: "lateral",
    warningDuration: 0.9
  },
  slidingBarrier: {
    sprite: "obstacleTrafficBarrier",
    width: 58,
    height: 16,
    collisionHitbox: { width: 52, height: 12 },
    angleOffset: Math.PI / 2,
    speed: 38,
    movementAxis: "lateral",
    warningDuration: 0.9
  },
  rotatingBarrier: {
    sprite: "obstacleRotating",
    width: 58,
    height: 12,
    collisionHitbox: { width: 54, height: 8 },
    angleOffset: Math.PI / 2,
    rotationSpeed: 1.25,
    warningDuration: 0.9
  }
};

export const OBSTACLE_MOVEMENT_PATTERNS = {
  horizontalSweep: {
    movementAxis: "horizontal",
    movementMode: "oscillate",
    movementBounds: { min: -26, max: 26 },
    movementInterval: 3.2,
    speed: 34
  },
  verticalSweep: {
    movementAxis: "vertical",
    movementMode: "oscillate",
    movementBounds: { min: -26, max: 26 },
    movementInterval: 3.2,
    speed: 34
  },
  alternatingSlide: {
    movementAxis: "lateral",
    movementMode: "alternate",
    movementBounds: { min: -22, max: 22 },
    movementInterval: 1.5,
    speed: 28
  },
  pathSweep: {
    movementMode: "path",
    movementInterval: 4.2,
    movementPath: [
      { t: 0, x: -18, y: 0 },
      { t: 0.25, x: 0, y: -16 },
      { t: 0.5, x: 18, y: 0 },
      { t: 0.75, x: 0, y: 16 },
      { t: 1, x: -18, y: 0 }
    ]
  },
  rotatingSweep: {
    movementMode: "rotate",
    movementInterval: 1.8,
    rotationSpeed: 2.1
  }
};

export const OBSTACLE_DIFFICULTIES = {
  easy: {
    maxActive: 5,
    spawnInterval: 11,
    speedMultiplier: 0.75
  },
  medium: {
    maxActive: 6,
    spawnInterval: 8.5,
    speedMultiplier: 1
  },
  hard: {
    maxActive: 7,
    spawnInterval: 6.5,
    speedMultiplier: 1.2
  },
  expert: {
    maxActive: 8,
    spawnInterval: 5,
    speedMultiplier: 1.45
  }
};
