export const TIME_FREEZE_CONFIG = Object.freeze({
  duration: 2.5,
  cooldown: 10,
  maxCharges: 3
});

export class TimeFreeze {
  constructor({
    duration = TIME_FREEZE_CONFIG.duration,
    cooldown = TIME_FREEZE_CONFIG.cooldown,
    maxCharges = TIME_FREEZE_CONFIG.maxCharges
  } = {}) {
    if (!Number.isFinite(duration) || duration <= 0
      || !Number.isFinite(cooldown) || cooldown < 0
      || !Number.isInteger(maxCharges) || maxCharges < 1) {
      throw new RangeError("Time Freeze requires a positive duration, nonnegative cooldown, and at least one charge.");
    }

    this.duration = duration;
    this.cooldown = cooldown;
    this.maxCharges = maxCharges;
    this.charges = maxCharges;
    this.remaining = 0;
    this.cooldownRemaining = 0;
  }

  get active() {
    return this.remaining > 0;
  }

  get state() {
    if (this.active) return "active";
    if (this.charges === 0) return "depleted";
    if (this.cooldownRemaining > 0) return "cooldown";
    return "ready";
  }

  get ready() {
    return this.state === "ready";
  }

  update(dt, input) {
    const remaining = this.remaining - dt;
    const cooldownRemaining = this.cooldownRemaining - dt;
    this.remaining = remaining <= 1e-9 ? 0 : remaining;
    this.cooldownRemaining = cooldownRemaining <= 1e-9 ? 0 : cooldownRemaining;

    if (input.wasPressed("Space") && this.ready) {
      this.charges -= 1;
      this.remaining = this.duration;
      this.cooldownRemaining = this.cooldown;
    }
  }
}
