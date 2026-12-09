export const TIME_FREEZE_CONFIG = Object.freeze({
  duration: 2.5,
  cooldown: 10,
  maxCharges: 3,
  startingCharges: 1,
  unlimitedCharges: false,
  cooldownAfterDuration: false
});

export class TimeFreeze {
  constructor({
    duration = TIME_FREEZE_CONFIG.duration,
    cooldown = TIME_FREEZE_CONFIG.cooldown,
    maxCharges = TIME_FREEZE_CONFIG.maxCharges,
    startingCharges = TIME_FREEZE_CONFIG.startingCharges,
    unlimitedCharges = TIME_FREEZE_CONFIG.unlimitedCharges,
    cooldownAfterDuration = TIME_FREEZE_CONFIG.cooldownAfterDuration
  } = {}) {
    if (!Number.isFinite(duration) || duration <= 0
      || !Number.isFinite(cooldown) || cooldown < 0
      || !Number.isInteger(maxCharges) || maxCharges < 1
      || !Number.isInteger(startingCharges) || startingCharges < 0
      || startingCharges > maxCharges
      || typeof unlimitedCharges !== "boolean"
      || typeof cooldownAfterDuration !== "boolean") {
      throw new RangeError("Time Freeze requires a positive duration, nonnegative cooldown, and at least one charge.");
    }

    this.duration = duration;
    this.cooldown = cooldown;
    this.maxCharges = maxCharges;
    this.charges = startingCharges;
    this.unlimitedCharges = unlimitedCharges;
    this.cooldownAfterDuration = cooldownAfterDuration;
    this.remaining = 0;
    this.cooldownRemaining = 0;
    this.elapsed = 0;
  }

  get active() {
    return this.remaining > 0;
  }

  get state() {
    if (this.active) return "active";
    if (this.cooldownRemaining > 0) return "recharging";
    if (!this.unlimitedCharges && this.charges === 0) return "depleted";
    return "ready";
  }

  get ready() {
    return this.state === "ready";
  }

  get cooldownProgress() {
    if (this.cooldown === 0) return 1;
    return Math.max(0, Math.min(1, 1 - this.cooldownRemaining / this.cooldown));
  }

  addCharges(amount = 1) {
    if (!Number.isInteger(amount) || amount < 1) {
      throw new RangeError("Added Time Freeze charges must be a positive integer.");
    }
    const added = Math.min(amount, this.maxCharges - this.charges);
    this.charges += added;
    return added;
  }

  update(dt, input) {
    this.elapsed += dt;
    const wasActive = this.active;
    const remaining = this.remaining - dt;
    const cooldownRemaining = this.cooldownRemaining - dt;
    this.remaining = remaining <= 1e-9 ? 0 : remaining;
    this.cooldownRemaining = cooldownRemaining <= 1e-9 ? 0 : cooldownRemaining;

    const expired = wasActive && !this.active;
    if (expired && this.cooldownAfterDuration) {
      this.cooldownRemaining = this.cooldown;
    }
    let activated = false;
    if (input.wasPressed("Space") && this.ready) {
      if (!this.unlimitedCharges) this.charges -= 1;
      this.remaining = this.duration;
      this.cooldownRemaining = this.cooldownAfterDuration ? 0 : this.cooldown;
      activated = true;
    }
    return { activated, expired };
  }
}
