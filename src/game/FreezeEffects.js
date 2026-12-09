const MAX_ICE_PARTICLES = 96;

export class FreezeEffects {
  constructor() {
    this.particles = [];
    this.elapsed = 0;
    this.emissionTimer = 0;
    this.activationRemaining = 0;
    this.expirationRemaining = 0;
    this.pickupRemaining = 0;
    this.activationOrigin = null;
    this.expirationOrigin = null;
    this.pickupOrigin = null;
  }

  triggerActivation(x, y) {
    this.activationRemaining = 0.72;
    this.activationOrigin = { x, y };
    this.emitBurst(x, y, 24, 45, 115);
  }

  triggerExpiration(x, y) {
    this.expirationRemaining = 0.78;
    this.expirationOrigin = { x, y };
    this.emitBurst(x, y, 18, 35, 90);
  }

  triggerPickup(x, y) {
    this.pickupRemaining = 0.48;
    this.pickupOrigin = { x, y };
    this.emitBurst(x, y, 12, 25, 70);
  }

  emitBurst(x, y, count, minimumSpeed, speedRange) {
    for (let index = 0; index < count && this.particles.length < MAX_ICE_PARTICLES; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = minimumSpeed + Math.random() * speedRange;
      const life = 0.34 + Math.random() * 0.46;
      this.particles.push({
        x,
        y,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed,
        life,
        maxLife: life,
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 8,
        size: 2 + Math.random() * 3
      });
    }
  }

  update(dt, frozen, obstacles) {
    this.elapsed += dt;
    this.activationRemaining = Math.max(0, this.activationRemaining - dt);
    this.expirationRemaining = Math.max(0, this.expirationRemaining - dt);
    this.pickupRemaining = Math.max(0, this.pickupRemaining - dt);

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(index, 1);
        continue;
      }
      particle.x += particle.velocityX * dt;
      particle.y += particle.velocityY * dt;
      particle.rotation += particle.rotationSpeed * dt;
      particle.velocityX *= Math.exp(-1.6 * dt);
      particle.velocityY *= Math.exp(-1.6 * dt);
    }

    if (!frozen) {
      this.emissionTimer = 0;
      return;
    }

    this.emissionTimer += dt;
    while (this.emissionTimer >= 0.09) {
      this.emissionTimer -= 0.09;
      const activeObstacles = obstacles.filter((obstacle) => obstacle.active);
      if (activeObstacles.length === 0) continue;
      const obstacle = activeObstacles[Math.floor(Math.random() * activeObstacles.length)];
      this.particles.push({
        x: obstacle.x + (Math.random() - 0.5) * obstacle.width,
        y: obstacle.y + (Math.random() - 0.5) * obstacle.height,
        velocityX: (Math.random() - 0.5) * 20,
        velocityY: -10 - Math.random() * 22,
        life: 0.48 + Math.random() * 0.24,
        maxLife: 0.72,
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 5,
        size: 2 + Math.random() * 2
      });
      if (this.particles.length > MAX_ICE_PARTICLES) this.particles.shift();
    }
  }

  render(ctx) {
    ctx.save();
    for (const particle of this.particles) {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.9;
      ctx.fillStyle = "#b9f4ff";
      ctx.shadowColor = "#62dfff";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -particle.size);
      ctx.lineTo(particle.size * 0.65, 0);
      ctx.lineTo(0, particle.size);
      ctx.lineTo(-particle.size * 0.65, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
