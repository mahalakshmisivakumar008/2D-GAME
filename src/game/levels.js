export const LEVELS = [
  {
    name: "Verdant Circuit",
    location: "PINE VALLEY",
    surface: "#263d32",
    infield: "#35563c",
    accent: "#d3fb64",
    sky: "#182b27",
    turnOutset: 160,
    grip: 1,
    rivalPace: 0.81,
    laps: 3,
    obstacles: {
      difficulty: "easy",
      layout: [
        { type: "trafficBarrier", progress: 0.16 },
        { type: "slidingObstacle", progress: 0.37, laneOffset: -22 },
        { type: "roadBlocker", progress: 0.61 }
      ],
      dynamicTypes: ["slidingObstacle", "trafficBarrier"]
    }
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
        { type: "slidingObstacle", progress: 0.32, laneOffset: -22 },
        { type: "trafficBarrier", progress: 0.49 },
        { type: "rotatingBarrier", progress: 0.7 }
      ],
      dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"]
    }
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
        { type: "slidingObstacle", progress: 0.28, laneOffset: 20 },
        { type: "roadBlocker", progress: 0.44 },
        { type: "rotatingBarrier", progress: 0.6 },
        { type: "slidingObstacle", progress: 0.76, laneOffset: -22 }
      ],
      dynamicTypes: ["slidingObstacle", "rotatingBarrier", "roadBlocker"]
    }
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
        { type: "slidingObstacle", progress: 0.26, laneOffset: -22 },
        { type: "rotatingBarrier", progress: 0.4 },
        { type: "trafficBarrier", progress: 0.55 },
        { type: "slidingObstacle", progress: 0.69, laneOffset: 22 },
        { type: "rotatingBarrier", progress: 0.78 }
      ],
      dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"]
    }
  }
];
