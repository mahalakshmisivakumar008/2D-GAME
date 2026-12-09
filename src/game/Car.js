import { normalizeHitbox } from "./collision.js";

const PLAYER_ROAD_MARGIN = 8;
const MAX_TIRE_PARTICLES = 48;
const MAX_COLLISION_PARTICLES = 48;
const MAX_PHYSICS_STEP = 1 / 60;

function approach(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export class Car {
  constructor({
    x,
    y,
    angle,
    color,
    name,
    isPlayer = false,
    sprite = null,
    collisionHitbox = null
  }) {
    this.startPose = { x, y, angle };
    this.color = color;
    this.name = name;
    this.isPlayer = isPlayer;
    this.sprite = sprite;
    this.collisionHitbox = normalizeHitbox(collisionHitbox, { width: 36, height: 18 });
    this.particles = [];
    this.reset();
  }

  reset() {
    this.x = this.startPose.x;
    this.y = this.startPose.y;
    this.angle = this.startPose.angle;
    this.speed = 0;
    this.velocityX = 0;
    this.velocityY = 0;
    this.steerVisual = 0;
    this.turnLean = 0;
    this.engineGlow = 0;
    this.brakeGlow = 0;
    this.collisionState = { wall: false, obstacleIds: [] };
    this.collisionEvents = [];
    this.collisionParticles = [];
    this.collisionAnimationTime = 0;
    this.collisionAnimationOrigin = { x: this.x, y: this.y };
    this.invulnerable = false;
    this.invulnerabilityTime = 0;
    this.particles.length = 0;
    this.particleTimer = 0;
  }

  update(dt, input, track, rivalSpeed = 0) {
    this.updateCollisionEffects(dt);
    if (!this.isPlayer) {
      this.speed = rivalSpeed;
      const road = track.nearestPoint(this.x, this.y);
      const target = track.points[(road.index + 12) % track.length];
      const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
      const angleDifference = Math.atan2(
        Math.sin(targetAngle - this.angle),
        Math.cos(targetAngle - this.angle)
      );
      this.angle += Math.max(-2.8 * dt, Math.min(2.8 * dt, angleDifference));
      this.velocityX = Math.cos(this.angle) * this.speed;
      this.velocityY = Math.sin(this.angle) * this.speed;
      this.x += this.velocityX * dt;
      this.y += this.velocityY * dt;
      return;
    }

    const stepCount = Math.max(1, Math.ceil(dt / MAX_PHYSICS_STEP));
    const stepDuration = dt / stepCount;
    for (let step = 0; step < stepCount; step += 1) {
      this.updatePlayer(stepDuration, input, track);
    }
  }

  updatePlayer(dt, input, track) {
    const accelerate = input.isDown("ArrowUp", "KeyW");
    const brake = input.isDown("ArrowDown", "KeyS");
    const left = input.isDown("ArrowLeft", "KeyA");
    const right = input.isDown("ArrowRight", "KeyD");
    const handbrake = input.isDown("ShiftLeft", "ShiftRight");
    const steering = Number(right) - Number(left);
    const road = track.nearestPoint(this.x, this.y);
    const onRoad = road.distance <= track.width * 0.5;
    const roadGrip = track.level.grip * (onRoad ? 1 : 0.48);
    const maxSpeed = onRoad ? 270 : 115;

    if (brake) {
      this.speed = this.speed > 0
        ? Math.max(0, this.speed - 420 * dt)
        : Math.max(-65, this.speed - 155 * dt);
    } else if (accelerate) {
      this.speed += (onRoad ? 235 : 105) * dt;
    } else {
      this.speed *= Math.exp(-(handbrake ? 1.8 : 0.52) * dt);
    }
    this.speed = Math.max(-65, Math.min(this.speed, maxSpeed));

    const speedRatio = Math.min(Math.abs(this.speed) / maxSpeed, 1);
    const steeringSensitivity = 2.65 * (0.2 + speedRatio * 0.8) * roadGrip;
    const handbrakeSteering = handbrake ? 1.3 : 1;
    this.angle += steering * steeringSensitivity * handbrakeSteering
      * dt * Math.sign(this.speed || 1);

    const forwardX = Math.cos(this.angle);
    const forwardY = Math.sin(this.angle);
    const lateralX = -forwardY;
    const lateralY = forwardX;
    let lateralSpeed = this.velocityX * lateralX + this.velocityY * lateralY;
    lateralSpeed += steering * speedRatio * (handbrake ? 95 : 18) * dt;
    lateralSpeed *= Math.exp(-(handbrake ? 2.8 : 10.5 * roadGrip) * dt);

    this.velocityX = forwardX * this.speed + lateralX * lateralSpeed;
    this.velocityY = forwardY * this.speed + lateralY * lateralSpeed;
    const nextX = this.x + this.velocityX * dt;
    const nextY = this.y + this.velocityY * dt;
    const hitboxMargin = Math.min(this.collisionHitbox.width, this.collisionHitbox.height) / 2;
    const constrained = track.constrainPoint(
      nextX,
      nextY,
      Math.min(PLAYER_ROAD_MARGIN, hitboxMargin)
    );
    const hitBoundary = constrained.x !== nextX || constrained.y !== nextY;
    this.x = constrained.x;
    this.y = constrained.y;

    if (hitBoundary) {
      const boundary = track.nearestPoint(this.x, this.y);
      let roadAngle = Math.atan2(
        boundary.next.y - boundary.previous.y,
        boundary.next.x - boundary.previous.x
      );
      if (this.speed < 0) roadAngle += Math.PI;
      if (Math.cos(roadAngle - this.angle) < 0) roadAngle += Math.PI;
      const angleDifference = Math.atan2(
        Math.sin(roadAngle - this.angle),
        Math.cos(roadAngle - this.angle)
      );
      this.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, angleDifference));
      this.speed *= Math.exp(-1.25 * dt);
      this.velocityX = Math.cos(this.angle) * this.speed;
      this.velocityY = Math.sin(this.angle) * this.speed;
    }

    this.steerVisual = approach(this.steerVisual, steering, 11, dt);
    this.turnLean = approach(this.turnLean, steering * speedRatio, 7, dt);
    this.engineGlow = approach(this.engineGlow, accelerate && !brake ? speedRatio : 0, 8, dt);
    this.brakeGlow = approach(this.brakeGlow, brake && Math.abs(this.speed) > 5 ? 1 : 0, 14, dt);

    const tireSlip = Math.abs(lateralSpeed);
    const tireSmoke = tireSlip > 24
      || (handbrake && steering !== 0 && Math.abs(this.speed) > 75)
      || (brake && Math.abs(this.speed) > 130);
    this.updateTireEffects(dt, tireSmoke);
  }

  updateTireEffects(dt, emitting) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.x += particle.velocityX * dt;
      particle.y += particle.velocityY * dt;
      particle.size += 7 * dt;
    }

    if (!emitting) {
      this.particleTimer = 0;
      return;
    }

    this.particleTimer += dt;
    while (this.particleTimer >= 0.035 && this.particles.length < MAX_TIRE_PARTICLES) {
      this.particleTimer -= 0.035;
      const side = Math.random() < 0.5 ? -1 : 1;
      const rearX = this.x - Math.cos(this.angle) * 14;
      const rearY = this.y - Math.sin(this.angle) * 14;
      this.particles.push({
        x: rearX - Math.sin(this.angle) * side * 7,
        y: rearY + Math.cos(this.angle) * side * 7,
        velocityX: -this.velocityX * 0.08 + (Math.random() - 0.5) * 18,
        velocityY: -this.velocityY * 0.08 + (Math.random() - 0.5) * 18,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        size: 2 + Math.random() * 2
      });
    }
  }

  triggerCollisionAnimation() {
    this.collisionAnimationTime = 0.42;
    this.collisionAnimationOrigin = { x: this.x, y: this.y };
    for (
      let index = 0;
      index < 18 && this.collisionParticles.length < MAX_COLLISION_PARTICLES;
      index += 1
    ) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 105;
      const life = 0.24 + Math.random() * 0.22;
      this.collisionParticles.push({
        x: this.x,
        y: this.y,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 2 + Math.random() * 2,
        color: index % 3 === 0 ? "#fff3a1" : "#ff765f"
      });
    }
  }

  updateCollisionEffects(dt) {
    this.collisionAnimationTime = Math.max(0, this.collisionAnimationTime - dt);
    for (let index = this.collisionParticles.length - 1; index >= 0; index -= 1) {
      const particle = this.collisionParticles[index];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.collisionParticles.splice(index, 1);
        continue;
      }
      particle.x += particle.velocityX * dt;
      particle.y += particle.velocityY * dt;
      particle.velocityX *= Math.exp(-2.2 * dt);
      particle.velocityY *= Math.exp(-2.2 * dt);
    }
  }

  render(ctx) {
    ctx.save();
    for (const particle of this.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.28;
      ctx.fillStyle = "#d9e0d7";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const particle of this.collisionParticles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + this.turnLean * 0.025);
    ctx.scale(1 + this.engineGlow * 0.025, 1 - this.engineGlow * 0.012);

    const glow = ctx.createRadialGradient(-22, 0, 1, -22, 0, 13);
    glow.addColorStop(0, `rgba(211, 251, 100, ${this.engineGlow * 0.55})`);
    glow.addColorStop(1, "rgba(211, 251, 100, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(-22, 0, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(-21, -9, 42, 22);
    ctx.fillStyle = "#12191a";
    ctx.fillRect(-15, -11, 8, 4);
    ctx.fillRect(-15, 7, 8, 4);
    ctx.save();
    ctx.translate(13, -9);
    ctx.rotate(this.steerVisual * 0.42);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    ctx.save();
    ctx.translate(13, 9);
    ctx.rotate(this.steerVisual * 0.42);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();

    if (this.invulnerable && Math.floor(this.invulnerabilityTime * 18) % 2 === 0) {
      ctx.globalAlpha = 0.42;
    }
    if (this.sprite) {
      ctx.drawImage(this.sprite, -24, -12, 48, 24);
    } else {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.roundRect(-20, -9, 40, 18, 5);
      ctx.fill();
      ctx.fillStyle = "rgba(10, 23, 28, 0.82)";
      ctx.beginPath();
      ctx.roundRect(-5, -7, 13, 14, 3);
      ctx.fill();
      ctx.fillStyle = "#f3f5e9";
      ctx.fillRect(15, -6, 3, 3);
      ctx.fillRect(15, 3, 3, 3);
      ctx.fillStyle = "#ff675f";
      ctx.fillRect(-19, -6, 3, 3);
      ctx.fillRect(-19, 3, 3, 3);
    }

    if (this.brakeGlow > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.brakeGlow;
      ctx.fillStyle = "#ff473f";
      ctx.shadowColor = "#ff473f";
      ctx.shadowBlur = 5 + this.brakeGlow * 10;
      ctx.fillRect(-22, -6, 4, 4);
      ctx.fillRect(-22, 2, 4, 4);
      ctx.restore();
    }
    ctx.restore();

    if (this.collisionAnimationTime > 0) {
      const progress = 1 - this.collisionAnimationTime / 0.42;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = "#ffb36b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        this.collisionAnimationOrigin.x,
        this.collisionAnimationOrigin.y,
        13 + progress * 24,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }
}
