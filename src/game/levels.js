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
    name: "Moving Blocker Challenge",
    location: "BLOCKER TEST CIRCUIT",
    surface: "#463631",
    infield: "#70503f",
    accent: "#ffc078",
    sky: "#302522",
    turnOutset: 185,
    trackWidth: 96,
    grip: 0.9,
    rivalPace: 0.9,
    timeLimit: 120,
    laps: 1,
    healthDisplay: "points",
    damage: {
      maxHealth: 3,
      damagePerHit: 1
    },
    damageOnWallContact: true,
    timeFreeze: {
      duration: 4,
      cooldown: 6,
      startingCharges: 3
    },
    obstacles: {
      difficulty: "medium",
      maxActive: 6,
      speedMultiplier: 1,
      layout: [
        {
          type: "trafficBarrier",
          progress: 0.11,
          pattern: "verticalSweep",
          speed: 30,
          movementBounds: { min: -20, max: 20 },
          movementInterval: 2.8,
          warningDuration: 1,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.27,
          pattern: "horizontalSweep",
          speed: 32,
          movementBounds: { min: -20, max: 20 },
          movementInterval: 2.8,
          warningDuration: 1,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.49,
          pattern: "horizontalSweep",
          syncGroup: "synchronized-gates",
          speed: 30,
          movementBounds: { min: -20, max: 20 },
          movementInterval: 2.8,
          warningDuration: 1,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.58,
          pattern: "verticalSweep",
          syncGroup: "synchronized-gates",
          speed: 30,
          movementBounds: { min: -20, max: 20 },
          movementInterval: 2.8,
          warningDuration: 1,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.77,
          pattern: "horizontalSweep",
          direction: -1,
          syncGroup: "alternating-gates",
          speed: 30,
          movementBounds: { min: -20, max: 20 },
          movementInterval: 2.8,
          warningDuration: 1,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.86,
          pattern: "alternatingSlide",
          direction: -1,
          syncGroup: "alternating-gates",
          speed: 32,
          movementBounds: { min: -25, max: 25 },
          movementInterval: 1.25,
          warningDuration: 1,
          movementIndicator: true
        }
      ],
      dynamicTypes: []
    },
    challengeSequences: [
      {
        id: "cross-axis",
        label: "CROSS-AXIS GATES",
        instruction: "READ THE HORIZONTAL + VERTICAL GAPS",
        startProgress: 0.05,
        checkpointId: "split-one",
        points: 350
      },
      {
        id: "synchronized",
        label: "SYNCHRONIZED GATES",
        instruction: "TIME THE LINKED MOVEMENT AND FREEZE",
        startProgress: 0.4,
        checkpointId: "split-two",
        points: 400
      },
      {
        id: "alternating",
        label: "ALTERNATING SLALOM",
        instruction: "FOLLOW THE CHANGING SAFE PASSAGE",
        startProgress: 0.72,
        checkpointId: "split-three",
        points: 450
      }
    ],
    checkpoints: [
      { id: "split-one", progress: 0.38, label: "SEQUENCE 1" },
      { id: "split-two", progress: 0.7, label: "SEQUENCE 2" },
      { id: "split-three", progress: 0.94, label: "SEQUENCE 3" }
    ],
    freezePowerUps: [
      { progress: 0.05, laneOffset: 14 },
      { progress: 0.55, laneOffset: -14 }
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
