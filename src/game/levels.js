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
    name: "Advanced Freeze Challenge",
    location: "CRYO CIRCUIT",
    surface: "#263b49",
    infield: "#3b6874",
    accent: "#83e3f3",
    sky: "#10232e",
    turnOutset: 125,
    trackWidth: 86,
    grip: 0.82,
    rivalPace: 0.93,
    timeLimit: 100,
    laps: 1,
    starThresholds: {
      three: 2450,
      two: 2050
    },
    healthDisplay: "points",
    damage: {
      maxHealth: 2,
      damagePerHit: 1
    },
    damageOnWallContact: true,
    timeFreeze: {
      duration: 3,
      cooldown: 8,
      startingCharges: 2
    },
    obstacles: {
      difficulty: "hard",
      maxActive: 6,
      speedMultiplier: 1.15,
      layout: [
        {
          type: "trafficBarrier",
          progress: 0.1,
          pattern: "horizontalSweep",
          syncGroup: "cross-axis",
          speed: 58,
          movementBounds: { min: -24, max: 24 },
          movementInterval: 2,
          warningDuration: 1.2,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.115,
          pattern: "verticalSweep",
          syncGroup: "cross-axis",
          speed: 48,
          movementBounds: { min: -22, max: 22 },
          movementInterval: 2,
          warningDuration: 1.1,
          movementIndicator: true
        },
        {
          type: "rotatingBarrier",
          progress: 0.45,
          pattern: "rotatingSweep",
          syncGroup: "orbit-slide",
          movementInterval: 1.4,
          rotationSpeed: 2.4,
          warningDuration: 1.2,
          movementIndicator: true
        },
        {
          type: "slidingBarrier",
          progress: 0.465,
          pattern: "pathSweep",
          syncGroup: "orbit-slide",
          speed: 42,
          movementInterval: 2.2,
          warningDuration: 0.9,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.82,
          pattern: "alternatingSlide",
          movementAxis: "lateral",
          syncGroup: "phase-lock",
          speed: 38,
          direction: 1,
          movementBounds: { min: -26, max: 26 },
          movementInterval: 1.1,
          warningDuration: 1.1,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.835,
          pattern: "alternatingSlide",
          movementAxis: "lateral",
          syncGroup: "phase-lock",
          speed: 38,
          direction: -1,
          movementBounds: { min: -26, max: 26 },
          movementInterval: 1.1,
          warningDuration: 1.1,
          movementIndicator: true
        }
      ],
      dynamicTypes: []
    },
    warningLights: [0.1, 0.115, 0.45, 0.465, 0.82, 0.835],
    challengeSequences: [
      {
        id: "cross-axis",
        label: "CROSS-AXIS PAIR",
        instruction: "FREEZE THE FAST HORIZONTAL + VERTICAL GATES",
        startProgress: 0.05,
        checkpointId: "cryo-one",
        requiresFreeze: true,
        points: 300,
        multiplier: 1
      },
      {
        id: "orbit-slide",
        label: "ROTATE + SLIDE",
        instruction: "READ THE ROTATION · SAVE CHARGE FOR THE FINAL PAIR",
        startProgress: 0.38,
        checkpointId: "cryo-two",
        requiresFreeze: false,
        points: 350,
        multiplier: 1.5
      },
      {
        id: "phase-lock",
        label: "PHASE-LOCK GATES",
        instruction: "FREEZE THE FINAL SYNCHRONIZED BLOCKERS",
        startProgress: 0.78,
        checkpointId: "cryo-three",
        requiresFreeze: true,
        points: 400,
        multiplier: 2
      }
    ],
    checkpoints: [
      { id: "cryo-one", progress: 0.35, label: "CRYO 1" },
      { id: "cryo-two", progress: 0.75, label: "CRYO 2" },
      { id: "cryo-three", progress: 0.96, label: "CRYO 3" }
    ],
    freezePowerUps: [
      { progress: 0.04, laneOffset: -12 },
      { progress: 0.58, laneOffset: 12 }
    ]
  },
  {
    name: "Ultimate Time Freeze Challenge",
    location: "NEON GRID",
    surface: "#182747",
    infield: "#101b35",
    accent: "#79f5ff",
    sky: "#090f26",
    turnOutset: 120,
    trackWidth: 78,
    grip: 0.92,
    rivalPace: 0.96,
    laps: 4,
    timeLimit: 90,
    finalChallenge: true,
    starThresholds: {
      three: 3400,
      two: 2800
    },
    healthDisplay: "points",
    damage: {
      maxHealth: 2,
      damagePerHit: 1
    },
    damageOnWallContact: true,
    timeFreeze: {
      duration: 2,
      cooldown: 10,
      maxCharges: 3,
      startingCharges: 3,
      unlimitedCharges: false
    },
    obstacles: {
      difficulty: "expert",
      maxActive: 8,
      speedMultiplier: 1.45,
      layout: [
        {
          type: "roadBlocker",
          progress: 0.08,
          pattern: "horizontalSweep",
          speed: 58,
          movementBounds: { min: -34, max: 34 },
          movementInterval: 1.45,
          warningDuration: 0.75,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.17,
          pattern: "verticalSweep",
          speed: 56,
          movementBounds: { min: -32, max: 32 },
          movementInterval: 1.4,
          warningDuration: 0.75,
          movementIndicator: true
        },
        {
          type: "rotatingBarrier",
          progress: 0.27,
          pattern: "rotatingSweep",
          rotationSpeed: 3.1,
          movementInterval: 1.1,
          warningDuration: 0.8,
          movementIndicator: true
        },
        {
          type: "slidingObstacle",
          progress: 0.36,
          pattern: "pathSweep",
          speed: 52,
          movementInterval: 1.25,
          warningDuration: 0.7,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.49,
          pattern: "horizontalSweep",
          syncGroup: "synchronized-overpass",
          speed: 62,
          movementBounds: { min: -30, max: 30 },
          movementInterval: 1.35,
          warningDuration: 0.8,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.505,
          pattern: "verticalSweep",
          syncGroup: "synchronized-overpass",
          speed: 60,
          movementBounds: { min: -30, max: 30 },
          movementInterval: 1.35,
          warningDuration: 0.8,
          movementIndicator: true
        },
        {
          type: "roadBlocker",
          progress: 0.7,
          pattern: "alternatingSlide",
          movementAxis: "lateral",
          syncGroup: "rapid-switches",
          speed: 56,
          movementBounds: { min: -30, max: 30 },
          movementInterval: 0.45,
          warningDuration: 0.65,
          movementIndicator: true
        },
        {
          type: "trafficBarrier",
          progress: 0.88,
          width: 72,
          height: 20,
          collisionHitbox: { width: 66, height: 16 },
          warningDuration: 0,
          movementIndicator: true,
          bossBarrier: true,
          movementPhases: [
            {
              label: "LATERAL SWEEP",
              duration: 3,
              warningDuration: 0.7,
              movementMode: "oscillate",
              movementAxis: "lateral",
              movementBounds: { min: -34, max: 34 },
              movementInterval: 1.4,
              speed: 72
            },
            {
              label: "LONGITUDINAL CROSS",
              duration: 3,
              warningDuration: 0.7,
              movementMode: "oscillate",
              movementAxis: "longitudinal",
              movementBounds: { min: -32, max: 32 },
              movementInterval: 1.3,
              speed: 70,
              direction: -1
            },
            {
              label: "ROTATION BURST",
              duration: 3,
              warningDuration: 0.8,
              movementMode: "rotate",
              movementAxis: "none",
              movementInterval: 0.65,
              rotationSpeed: 3.8,
              direction: 1,
              angleOffset: 0
            }
          ]
        }
      ],
      dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"],
      dynamicPatterns: ["alternatingSlide", "horizontalSweep", "pathSweep"]
    },
    warningLights: [0.08, 0.17, 0.27, 0.36, 0.49, 0.505, 0.7, 0.88],
    challengeSequences: [
      {
        id: "cross-axis-entry",
        label: "CROSS-AXIS ENTRY",
        instruction: "THREAD THE HORIZONTAL AND VERTICAL GATES",
        startProgress: 0.04,
        checkpointId: "grid-sector-one",
        lap: 1,
        requiresFreeze: false,
        points: 400,
        multiplier: 1
      },
      {
        id: "rotating-lanes",
        label: "ROTATING LANES",
        instruction: "READ THE ROTATING AND SLIDING OPENINGS",
        startProgress: 0.22,
        checkpointId: "grid-sector-two",
        lap: 2,
        requiresFreeze: false,
        points: 500,
        multiplier: 1.25
      },
      {
        id: "sync-switches",
        label: "SYNC SWITCHES",
        instruction: "FOLLOW THE SYNCHRONIZED RAPID REVERSALS",
        startProgress: 0.45,
        checkpointId: "grid-sector-three",
        lap: 3,
        requiresFreeze: false,
        points: 600,
        multiplier: 1.5
      },
      {
        id: "final-barrier",
        label: "FINAL BARRIER",
        instruction: "SAVE A FREEZE CHARGE FOR THE BOSS CROSSING",
        startProgress: 0.82,
        checkpointId: "grid-boss-clear",
        lap: 4,
        requiresFreeze: true,
        points: 800,
        multiplier: 2
      }
    ],
    checkpoints: [
      { id: "grid-sector-one", progress: 0.2, lap: 1, label: "SECTOR 1" },
      { id: "grid-sector-two", progress: 0.43, lap: 2, label: "SECTOR 2" },
      { id: "grid-sector-three", progress: 0.68, lap: 3, label: "SECTOR 3" },
      { id: "grid-boss-clear", progress: 0.96, lap: 4, label: "BOSS CLEAR" }
    ],
    freezePowerUps: [
      { progress: 0.03, laneOffset: 16 },
      { progress: 0.62, laneOffset: -16 }
    ]
  }
];
