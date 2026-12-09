export class DamageManager {
  constructor({
    maxHealth = 100,
    damagePerHit = 25,
    invulnerabilityDuration = 1.5
  } = {}) {
    if (!Number.isFinite(maxHealth) || !(maxHealth > 0)
      || !Number.isFinite(damagePerHit) || !(damagePerHit > 0)
      || !Number.isFinite(invulnerabilityDuration) || !(invulnerabilityDuration >= 0)) {
      throw new RangeError("Damage settings must be positive values.");
    }

    this.maxHealth = maxHealth;
    this.health = maxHealth;
    this.damagePerHit = damagePerHit;
    this.invulnerabilityDuration = invulnerabilityDuration;
    this.invulnerabilityRemaining = 0;
    this.collisionCount = 0;
  }

  get invulnerable() {
    return this.invulnerabilityRemaining > 0;
  }

  update(dt) {
    const remaining = this.invulnerabilityRemaining - dt;
    this.invulnerabilityRemaining = remaining <= 1e-9 ? 0 : remaining;
  }

  registerCollision(hitCount = 1) {
    if (!Number.isInteger(hitCount) || hitCount < 1) {
      throw new RangeError("Collision hit count must be a positive integer.");
    }

    this.collisionCount += hitCount;
    const damaged = !this.invulnerable && this.health > 0;
    if (damaged) {
      this.health = Math.max(0, this.health - this.damagePerHit);
      this.invulnerabilityRemaining = this.invulnerabilityDuration;
    }

    return {
      damaged,
      gameOver: this.health === 0,
      health: this.health,
      collisionCount: this.collisionCount
    };
  }
}
