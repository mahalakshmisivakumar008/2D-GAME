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
    offset = 0
  }) {
    this.id = id;
    this.type = type;
    this.position = { x: position.x, y: position.y };
    this.origin = { x: origin.x, y: origin.y };
    this.width = width;
    this.height = height;
    this.speed = Math.max(0, speed);
    this.direction = direction < 0 ? -1 : 1;
    this.sprite = sprite;
    this.angle = angle;
    this.rotationSpeed = rotationSpeed;
    this.movementAxis = { x: movementAxis.x, y: movementAxis.y };
    this.movementBounds = movementBounds ? {
      min: movementBounds.min,
      max: movementBounds.max
    } : null;
    this.offset = offset;
    this.active = true;
  }

  get x() {
    return this.position.x;
  }

  get y() {
    return this.position.y;
  }

  update(dt) {
    if (!this.active) return;

    if (this.movementBounds && this.speed > 0) {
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

    this.angle = (this.angle + this.rotationSpeed * this.direction * dt) % (Math.PI * 2);
  }

  deactivate() {
    this.active = false;
  }

  render(ctx) {
    if (!this.active) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (this.sprite) {
      ctx.drawImage(this.sprite, -this.width / 2, -this.height / 2, this.width, this.height);
    } else {
      ctx.fillStyle = this.type === "slidingObstacle" ? "#ffbd72" : "#df584f";
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
      ctx.strokeStyle = "#f2f0e5";
      ctx.lineWidth = 2;
      ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
    }
    ctx.restore();
  }
}
