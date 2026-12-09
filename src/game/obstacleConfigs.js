export const OBSTACLE_TYPES = {
  roadBlocker: {
    sprite: "obstacleRoadBlocker",
    width: 62,
    height: 18,
    angleOffset: Math.PI / 2
  },
  trafficBarrier: {
    sprite: "obstacleTrafficBarrier",
    width: 58,
    height: 16,
    angleOffset: Math.PI / 2
  },
  slidingObstacle: {
    sprite: "obstacleSliding",
    width: 24,
    height: 24,
    speed: 26,
    movementBounds: { min: -22, max: 22 },
    movementAxis: "lateral"
  },
  rotatingBarrier: {
    sprite: "obstacleRotating",
    width: 58,
    height: 12,
    angleOffset: Math.PI / 2,
    rotationSpeed: 1.25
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
