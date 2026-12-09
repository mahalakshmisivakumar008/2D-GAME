export const LEVELS = [
  {
    name: "Beginner Training Road",
    location: "TRAINING GROUNDS",
    surface: "#31543d",
    infield: "#416b48",
    accent: "#d3fb64",
    sky: "#182b27",
    turnOutset: 160,
    trackWidth: 160,
    grip: 1,
    practice: true,
    timeLimit: null,
    laps: 1,
    startPosition: { x: 300, y: 435, angle: 0 },
    finishZone: { progress: 0, label: "START / FINISH" },
    healthDisplay: "points",
    damage: {
      maxHealth: 3,
      damagePerHit: 1
    },
    damageOnWallContact: true,
    timeFreeze: {
      duration: 5,
      cooldown: 3,
      startingCharges: 3,
      unlimitedCharges: true,
      cooldownAfterDuration: true
    },
    tutorial: true,
    trainingObjectives: [
      { id: "drive", instruction: "MOVE THE KART: DRIVE TO THE FIRST CHECKPOINT", points: 150 },
      { id: "observe", instruction: "OBSERVE THE SLOW HAZARD MOVING", points: 250 },
      { id: "freeze", instruction: "PRESS SPACE TO FREEZE THE OBSTACLES", points: 200 },
      { id: "avoid", instruction: "AVOID COLLISIONS TO THE SAFE CHECKPOINT", points: 200 },
      { id: "finish", instruction: "REACH THE CHECKERED FINISH LINE", points: 200 }
    ],
    checkpoints: [
      { id: "observation", progress: 0.18, label: "OBSERVE" },
      { id: "freeze-gate", progress: 0.43, label: "FREEZE" },
      { id: "safe-return", progress: 0.82, label: "SAFE" }
    ],
    obstacles: {
      difficulty: "easy",
      maxActive: 2,
      speedMultiplier: 0.75,
      layout: [
        {
          type: "slidingObstacle",
          progress: 0.18,
          pattern: "alternatingSlide",
          speed: 8,
          movementBounds: { min: -22, max: 22 },
          movementInterval: 5.5,
          warningDuration: 0.45
        },
        {
          type: "slidingObstacle",
          progress: 0.68,
          pattern: "alternatingSlide",
          speed: 8,
          movementBounds: { min: -22, max: 22 },
          movementInterval: 5.5,
          phaseOffset: 2.75,
          warningDuration: 0.45
        }
      ],
      dynamicTypes: []
    },
    freezePowerUps: []
  },
  {
    name: "Sunset Run",
    location: "COPPER COAST",
    surface: "#45352d",
    infield: "#72513b",
    accent: "#ffbd72",
    sky: "#382720",
    turnOutset: 195,
    grip: 0.94,
    rivalPace: 0.87,
    laps: 3,
    obstacles: {
      difficulty: "medium",
      layout: [
        { type: "roadBlocker", progress: 0.14 },
        {
          type: "slidingObstacle",
          progress: 0.32,
          pattern: "pathSweep",
          syncGroup: "sunset-gates"
        },
        { type: "trafficBarrier", progress: 0.49 },
        {
          type: "rotatingBarrier",
          progress: 0.7,
          pattern: "rotatingSweep",
          syncGroup: "sunset-gates",
          phaseOffset: 1.2
        }
      ],
      dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"],
      dynamicPatterns: ["horizontalSweep", "pathSweep"]
    },
    freezePowerUps: [
      { progress: 0.1, laneOffset: 16 },
      { progress: 0.86, laneOffset: -16 }
    ]
  },
  {
    name: "Frostline GP",
    location: "NORTH RIDGE",
    surface: "#293b48",
    infield: "#4b6873",
    accent: "#83e3f3",
    sky: "#172934",
    turnOutset: 125,
    grip: 0.84,
    rivalPace: 0.91,
    laps: 4,
    obstacles: {
      difficulty: "hard",
      layout: [
        { type: "trafficBarrier", progress: 0.12 },
        {
          type: "slidingObstacle",
          progress: 0.28,
          pattern: "alternatingSlide",
          syncGroup: "frostline-chicane"
        },
        { type: "roadBlocker", progress: 0.44 },
        { type: "rotatingBarrier", progress: 0.6 },
        {
          type: "slidingObstacle",
          progress: 0.76,
          pattern: "alternatingSlide",
          phaseOffset: 0.75,
          syncGroup: "frostline-chicane"
        }
      ],
      dynamicTypes: ["slidingObstacle", "rotatingBarrier", "roadBlocker"],
      dynamicPatterns: ["verticalSweep", "pathSweep"]
    },
    freezePowerUps: [
      { progress: 0.1, laneOffset: -16 },
      { progress: 0.9, laneOffset: 16 }
    ]
  },
  {
    name: "Midnight Metro",
    location: "NOVA CITY",
    surface: "#302d43",
    infield: "#51416a",
    accent: "#d78cff",
    sky: "#211b35",
    turnOutset: 175,
    grip: 0.92,
    rivalPace: 0.96,
    laps: 4,
    obstacles: {
      difficulty: "expert",
      layout: [
        { type: "roadBlocker", progress: 0.12 },
        {
          type: "slidingObstacle",
          progress: 0.26,
          pattern: "pathSweep",
          syncGroup: "metro-wave"
        },
        {
          type: "rotatingBarrier",
          progress: 0.4,
          pattern: "rotatingSweep",
          syncGroup: "metro-wave"
        },
        { type: "trafficBarrier", progress: 0.55 },
        {
          type: "slidingObstacle",
          progress: 0.69,
          pattern: "pathSweep",
          phaseOffset: 2.1,
          syncGroup: "metro-wave"
        },
        {
          type: "rotatingBarrier",
          progress: 0.78,
          pattern: "rotatingSweep",
          phaseOffset: 0.9,
          syncGroup: "metro-wave"
        }
      ],
      dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"],
      dynamicPatterns: ["alternatingSlide", "horizontalSweep", "pathSweep"]
    },
    freezePowerUps: [
      { progress: 0.03, laneOffset: 16 },
      { progress: 0.93, laneOffset: -16 }
    ]
  }
];
