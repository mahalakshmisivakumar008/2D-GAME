import { normalizeHitbox } from "./collision.js";

export class Obstacle {
  constructor({
    id,
    type,
    position,
    origin = position,
    width,
    height,
    speed = 0,
    direction = 1,
    sprite = null,
    angle = 0,
    rotationSpeed = 0,
    movementAxis = { x: 0, y: 0 },
    movementBounds = null,
    movementMode = "bounce",
    movementInterval = 0,
    movementPath = null,
    phaseOffset = 0,
    syncGroup = null,
    warningDuration = 0,
    movementIndicator = false,
    rotationDirection = direction,
    offset = 0,
    collisionHitbox = null,
    movementPhases = null,
    bossBarrier = false
  }) {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      throw new TypeError("Obstacle position must contain finite x and y coordinates.");
    }
    if (!(width > 0) || !(height > 0)) {
      throw new RangeError("Obstacle width and height must be positive.");
    }
    if (movementBounds
      && (!Number.isFinite(movementBounds.min)
        || !Number.isFinite(movementBounds.max)
        || movementBounds.min >= movementBounds.max)) {
      throw new RangeError("Obstacle movement bounds must have finite min and max values.");
    }
    if (movementPhases !== null && (!Array.isArray(movementPhases) || movementPhases.length === 0)) {
      throw new TypeError("Obstacle movement phases must be a non-empty array.");
    }

    this.id = id;
    this.type = type;
    this.position = { x: position.x, y: position.y };
    this.origin = { x: origin.x, y: origin.y };
    this.width = width;
    this.height = height;
    this.collisionHitbox = normalizeHitbox(collisionHitbox, { width, height });
    this.speed = Math.max(0, speed);
    this.direction = direction < 0 ? -1 : 1;
    this.initialDirection = this.direction;
    this.sprite = sprite;
    this.angle = angle;
    this.baseAngle = angle;
    this.rotationSpeed = rotationSpeed;
    this.rotationDirection = rotationDirection < 0 ? -1 : 1;
    this.movementAxis = { x: movementAxis.x, y: movementAxis.y };
    this.movementBounds = movementBounds ? {
      min: movementBounds.min,
      max: movementBounds.max
    } : null;
    this.movementMode = movementMode;
    this.movementInterval = movementInterval;
    this.movementPath = movementPath
      ? [...movementPath].sort((a, b) => a.t - b.t)
      : null;
    this.phaseOffset = phaseOffset;
    this.syncGroup = syncGroup;
    this.warningDuration = warningDuration;
    this.movementIndicator = movementIndicator;
    this.warningRemaining = warningDuration;
    this.elapsed = 0;
    this.offset = offset;
    this.active = true;
    this.bossBarrier = bossBarrier;
    this.movementPhases = movementPhases
      ? movementPhases.map((phase) => {
        if (!phase || !Number.isFinite(phase.duration) || phase.duration <= 0
          || !Number.isFinite(phase.warningDuration ?? 0)
          || (phase.warningDuration ?? 0) < 0
          || (phase.warningDuration ?? 0) >= phase.duration
          || !phase.movementAxis
          || !Number.isFinite(phase.movementAxis.x)
          || !Number.isFinite(phase.movementAxis.y)) {
          throw new TypeError("Each obstacle movement phase needs a duration, warning, and movement axis.");
        }
        return { ...phase };
      })
      : null;
    this.phaseCycleDuration = this.movementPhases
      ? this.movementPhases.reduce((total, phase) => total + phase.duration, 0)
      : 0;
    this.phaseIndex = -1;
    this.phaseLabel = "";
    this.pathTimeScale = this.getPathTimeScale();
    if (this.movementPath && this.movementInterval > 0) this.updatePath(0);
    if (this.movementMode === "oscillate" && this.movementBounds && this.speed > 0) {
      this.updateOscillation(0);
    }
  }

  get x() {
    return this.position.x;
  }

  get y() {
    return this.position.y;
  }

  update(dt, synchronizedTime = null) {
    if (!this.active) return;
    if (this.movementPhases) {
      this.updatePhasedMovement(dt, synchronizedTime);
      return;
    }

    if (this.warningRemaining > 0) {
      this.warningRemaining = Math.max(0, this.warningRemaining - dt);
      if (this.warningRemaining > 0) return;
    }

    const time = synchronizedTime === null ? this.elapsed + dt : synchronizedTime;
    this.elapsed = time;

    if (this.movementPath && this.movementInterval > 0) {
      this.updatePath(time);
    } else if (this.movementBounds && this.speed > 0 && this.movementMode === "oscillate") {
      this.updateOscillation(time);
    } else if (this.movementBounds && this.speed > 0) {
      this.updateLinearMotion(dt, time);
    }

    if (this.movementMode === "rotate" && this.movementInterval > 0) {
      const intervalIndex = Math.floor((time + this.phaseOffset) / this.movementInterval);
      this.rotationDirection = intervalIndex % 2 === 0
        ? this.initialDirection
        : -this.initialDirection;
    }
    this.angle = (this.angle + this.rotationSpeed * this.rotationDirection * dt) % (Math.PI * 2);
  }

  updatePhasedMovement(dt, synchronizedTime) {
    const time = synchronizedTime === null ? this.elapsed + dt : synchronizedTime;
    this.elapsed = time;
    const phaseTime = (((time + this.phaseOffset) % this.phaseCycleDuration)
      + this.phaseCycleDuration) % this.phaseCycleDuration;
    let phaseStart = 0;
    let phaseIndex = 0;
    while (phaseIndex < this.movementPhases.length - 1
      && phaseTime >= phaseStart + this.movementPhases[phaseIndex].duration) {
      phaseStart += this.movementPhases[phaseIndex].duration;
      phaseIndex += 1;
    }

    const phase = this.movementPhases[phaseIndex];
    const phaseElapsed = phaseTime - phaseStart;
    if (phaseIndex !== this.phaseIndex) {
      this.phaseIndex = phaseIndex;
      this.applyMovementPhase(phase);
    }

    this.warningRemaining = Math.max(0, phase.warningDuration - phaseElapsed);
    if (this.warningRemaining > 0) return;

    const movementElapsed = phaseElapsed - phase.warningDuration;
    if (this.movementMode === "oscillate" && this.movementBounds && this.speed > 0) {
      this.updateOscillation(movementElapsed);
    } else if (this.movementBounds && this.speed > 0) {
      this.updateLinearMotion(dt, movementElapsed);
    }
    if (this.movementMode === "rotate" && this.movementInterval > 0) {
      const intervalIndex = Math.floor(
        (movementElapsed + this.phaseOffset) / this.movementInterval
      );
      this.rotationDirection = intervalIndex % 2 === 0
        ? this.initialDirection
        : -this.initialDirection;
    }
    this.angle = (this.angle + this.rotationSpeed * this.rotationDirection * dt) % (Math.PI * 2);
  }

  applyMovementPhase(phase) {
    this.movementMode = phase.movementMode;
    this.movementAxis = { x: phase.movementAxis.x, y: phase.movementAxis.y };
    this.movementBounds = phase.movementBounds ? { ...phase.movementBounds } : null;
    this.movementPath = phase.movementPath
      ? [...phase.movementPath].sort((a, b) => a.t - b.t)
      : null;
    this.speed = Math.max(0, phase.speed ?? this.speed);
    this.direction = phase.direction < 0 ? -1 : 1;
    this.initialDirection = this.direction;
    this.rotationSpeed = phase.rotationSpeed ?? 0;
    this.rotationDirection = phase.rotationDirection < 0 ? -1 : this.direction;
    this.movementInterval = phase.movementInterval ?? 0;
    this.warningDuration = phase.warningDuration ?? 0;
    this.phaseLabel = phase.label || "";
    this.offset = 0;
    this.angle = this.baseAngle + (phase.angleOffset ?? 0);
    this.pathTimeScale = this.getPathTimeScale();
  }

  updateLinearMotion(dt, time) {
    if (this.movementMode === "alternate" && this.movementInterval > 0) {
      const intervalIndex = Math.floor((time + this.phaseOffset) / this.movementInterval);
      this.direction = this.initialDirection * (intervalIndex % 2 === 0 ? 1 : -1);
    }

    const { min, max } = this.movementBounds;
    this.offset += this.speed * this.direction * dt;
    while (this.offset > max || this.offset < min) {
      if (this.offset > max) {
        this.offset = max - (this.offset - max);
        this.direction = -1;
      } else {
        this.offset = min + (min - this.offset);
        this.direction = 1;
      }
    }
    this.position.x = this.origin.x + this.movementAxis.x * this.offset;
    this.position.y = this.origin.y + this.movementAxis.y * this.offset;
  }

  updateOscillation(time) {
    const { min, max } = this.movementBounds;
    const interval = this.movementInterval || (Math.PI * (max - min)) / this.speed;
    const amplitude = (max - min) / 2;
    const requestedRate = (Math.PI * 2) / interval;
    const speedLimitedRate = this.speed / Math.max(amplitude, 0.001);
    const cycleRate = Math.min(requestedRate, speedLimitedRate);
    const phase = (time + this.phaseOffset) * cycleRate;
    const cycle = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    this.offset = min + (max - min) * (0.5 - Math.cos(cycle) * 0.5);
    this.direction = Math.sin(cycle) >= 0 ? this.initialDirection : -this.initialDirection;
    this.position.x = this.origin.x + this.movementAxis.x * this.offset;
    this.position.y = this.origin.y + this.movementAxis.y * this.offset;
  }

  getPathTimeScale() {
    if (!this.movementPath || !this.movementInterval || this.speed <= 0) return 1;
    let fastestSegment = 0;
    for (let index = 0; index < this.movementPath.length - 1; index += 1) {
      const start = this.movementPath[index];
      const end = this.movementPath[index + 1];
      const segmentTime = (end.t - start.t) * this.movementInterval;
      if (segmentTime <= 0) continue;
      const segmentDistance = Math.hypot(end.x - start.x, end.y - start.y);
      fastestSegment = Math.max(fastestSegment, segmentDistance / segmentTime);
    }
    return fastestSegment > 0 ? Math.min(1, this.speed / fastestSegment) : 1;
  }

  updatePath(time) {
    const phase = (((time * this.pathTimeScale + this.phaseOffset) % this.movementInterval)
      + this.movementInterval) % this.movementInterval / this.movementInterval;
    const path = this.movementPath;
    let start = path[0];
    let end = path[path.length - 1];

    for (let index = 0; index < path.length - 1; index += 1) {
      if (phase >= path[index].t && phase <= path[index + 1].t) {
        start = path[index];
        end = path[index + 1];
        break;
      }
    }

    const span = end.t - start.t;
    const amount = span > 0 ? (phase - start.t) / span : 0;
    this.position.x = this.origin.x + start.x + (end.x - start.x) * amount;
    this.position.y = this.origin.y + start.y + (end.y - start.y) * amount;
  }

  deactivate() {
    this.active = false;
  }

  render(ctx, frozen = false) {
    if (!this.active) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (frozen) {
      ctx.shadowColor = "#62dfff";
      ctx.shadowBlur = 15;
    }
    if (this.warningRemaining > 0) {
      const warningElapsed = this.warningDuration - this.warningRemaining;
      ctx.globalAlpha = 0.55 + Math.sin(warningElapsed * 20) * 0.25;
      ctx.strokeStyle = "#ff675f";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, this.width / 2 + 7, this.height / 2 + 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    if (this.sprite) {
      ctx.drawImage(this.sprite, -this.width / 2, -this.height / 2, this.width, this.height);
    } else {
      ctx.fillStyle = this.type === "slidingObstacle" ? "#ffbd72" : "#df584f";
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
      ctx.strokeStyle = "#f2f0e5";
      ctx.lineWidth = 2;
      ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
    }
    if (this.movementIndicator && this.speed > 0 && !frozen) {
      const directionAngle = Math.atan2(
        this.movementAxis.y * this.direction,
        this.movementAxis.x * this.direction
      ) - this.angle;
      ctx.save();
      ctx.rotate(directionAngle);
      ctx.translate(0, -this.height / 2 - 8);
      ctx.strokeStyle = "#ffdc75";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(2, -4);
      ctx.moveTo(6, 0);
      ctx.lineTo(2, 4);
      ctx.stroke();
      ctx.restore();
    }
    if (frozen) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(142, 237, 255, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
    }
    ctx.restore();
  }
}
