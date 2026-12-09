export class TimeFreeze {
  constructor({ duration = 2.5, cooldown = 10 } = {}) {
    this.duration = duration;
    this.cooldown = cooldown;
    this.remaining = 0;
    this.cooldownRemaining = 0;
  }

  get active() {
    return this.remaining > 0;
  }

  update(dt, input) {
    const remaining = this.remaining - dt;
    const cooldownRemaining = this.cooldownRemaining - dt;
    this.remaining = remaining <= 1e-9 ? 0 : remaining;
    this.cooldownRemaining = cooldownRemaining <= 1e-9 ? 0 : cooldownRemaining;

    if (input.wasPressed("KeyT") && !this.active && this.cooldownRemaining === 0) {
      this.remaining = this.duration;
      this.cooldownRemaining = this.cooldown;
    }
  }
}
