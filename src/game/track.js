function createSegments(turnOutset) {
  return [
    { from: [270, 435], to: [730, 435], control1: [420, 435], control2: [580, 435] },
    { from: [730, 435], to: [730, 165], control1: [730 + turnOutset, 435], control2: [730 + turnOutset, 165] },
    { from: [730, 165], to: [270, 165], control1: [580, 165], control2: [420, 165] },
    { from: [270, 165], to: [270, 435], control1: [270 - turnOutset, 165], control2: [270 - turnOutset, 435] }
  ];
}

function cubicPoint(segment, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * segment.from[0]
      + 3 * uu * t * segment.control1[0]
      + 3 * u * tt * segment.control2[0]
      + tt * t * segment.to[0],
    y: uu * u * segment.from[1]
      + 3 * uu * t * segment.control1[1]
      + 3 * u * tt * segment.control2[1]
      + tt * t * segment.to[1]
  };
}

export class Track {
  constructor(level) {
    this.level = level;
    this.width = 108;
    this.segments = createSegments(level.turnOutset);
    this.points = [];
    const samplesPerSegment = 50;

    this.segments.forEach((segment) => {
      for (let i = 0; i < samplesPerSegment; i += 1) {
        this.points.push(cubicPoint(segment, i / samplesPerSegment));
      }
    });
    this.length = this.points.length;
  }

  nearestPoint(x, y) {
    let nearestIndex = 0;
    let nearestDistanceSquared = Infinity;

    for (let index = 0; index < this.points.length; index += 1) {
      const point = this.points[index];
      const dx = x - point.x;
      const dy = y - point.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestIndex = index;
      }
    }

    return {
      index: nearestIndex,
      distance: Math.sqrt(nearestDistanceSquared),
      point: this.points[nearestIndex],
      next: this.points[(nearestIndex + 1) % this.length],
      previous: this.points[(nearestIndex + this.length - 1) % this.length]
    };
  }
}
