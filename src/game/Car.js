const PLAYER_ROAD_MARGIN = 32;

export class Car {
  constructor({ x, y, angle, color, name, isPlayer = false, sprite = null }) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.startPose = { x, y, angle };
    this.speed = 0;
    this.color = color;
    this.name = name;
    this.isPlayer = isPlayer;
    this.sprite = sprite;
    this.steerVisual = 0;
  }

  reset() {
    this.x = this.startPose.x;
    this.y = this.startPose.y;
    this.angle = this.startPose.angle;
    this.speed = 0;
    this.steerVisual = 0;
  }

  update(dt, input, track, rivalSpeed = 0) {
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
      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;
      return;
    }

    const accelerate = input.isDown("ArrowUp", "KeyW");
    const brake = input.isDown("ArrowDown", "KeyS");
    const left = input.isDown("ArrowLeft", "KeyA");
    const right = input.isDown("ArrowRight", "KeyD");
    const handbrake = input.isDown("Space");
    const road = track.nearestPoint(this.x, this.y);
    const onRoad = road.distance <= track.width * 0.55;
    const grip = track.level.grip * (onRoad ? 1 : 0.42);
    const maxSpeed = onRoad ? 270 : 115;

    if (accelerate) this.speed += (onRoad ? 235 : 105) * dt;
    if (brake) this.speed -= 330 * dt;
    if (!accelerate && !brake) this.speed *= Math.pow(handbrake ? 0.91 : 0.985, dt * 60);
    this.speed = Math.max(-65, Math.min(this.speed, maxSpeed));

    const steering = Number(right) - Number(left);
    const steeringPower = (0.65 + Math.min(Math.abs(this.speed) / 140, 1.2)) * grip;
    this.angle += steering * steeringPower * dt * Math.sign(this.speed || 1);
    if (handbrake) this.speed *= Math.pow(0.94, dt * 60);

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
    const constrained = track.constrainPoint(this.x, this.y, PLAYER_ROAD_MARGIN);
    this.x = constrained.x;
    this.y = constrained.y;
    this.steerVisual += (steering - this.steerVisual) * Math.min(dt * 9, 1);
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(-21, -9, 42, 22);
    ctx.fillStyle = "#12191a";
    ctx.fillRect(-15, -11, 8, 4);
    ctx.fillRect(-15, 7, 8, 4);
    ctx.save();
    ctx.translate(13, -9);
    ctx.rotate(this.steerVisual * 0.35);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    ctx.save();
    ctx.translate(13, 9);
    ctx.rotate(this.steerVisual * 0.35);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();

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
    ctx.restore();
  }
}
