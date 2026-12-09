import { aabbIntersects, getAabb } from "./collision.js";

export class FreezePowerUpManager {
  constructor(track, layout = []) {
    this.track = track;
    this.elapsed = 0;
    this.pickups = layout.map((definition, index) => {
      if (!Number.isFinite(definition.progress)) {
        throw new TypeError("Freeze power-up progress must be finite.");
      }
      const pointIndex = Math.floor((((definition.progress % 1) + 1) % 1) * track.length);
      const point = track.points[pointIndex];
      const previous = track.points[(pointIndex + track.length - 1) % track.length];
      const next = track.points[(pointIndex + 1) % track.length];
      const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
      const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
      const laneOffset = definition.laneOffset ?? 0;
      const x = point.x + normal.x * laneOffset;
      const y = point.y + normal.y * laneOffset;
      return {
        id: index + 1,
        x,
        y,
        baseY: y,
        angle: 0,
        width: 24,
        height: 28,
        collisionHitbox: { width: 20, height: 24 },
        charges: definition.charges ?? 1,
        elapsed: 0,
        active: true
      };
    });
  }

  update(dt, player, timeFreeze) {
    this.elapsed += dt;
    const collected = [];
    this.pickups.forEach((pickup) => {
      if (!pickup.active) return;
      pickup.elapsed += dt;
      pickup.angle = pickup.elapsed * 0.75;
      pickup.y = pickup.baseY + Math.sin(pickup.elapsed * 2.5) * 2;
      if (!aabbIntersects(getAabb(player), getAabb(pickup))) return;
      const addedCharges = timeFreeze.addCharges(pickup.charges);
      if (addedCharges === 0) return;
      pickup.active = false;
      collected.push(pickup);
    });
    return collected;
  }

  render(renderer) {
    this.pickups.forEach((pickup) => {
      if (pickup.active) renderer.drawFreezePickup(pickup);
    });
  }
}
