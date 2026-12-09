export function normalizeHitbox(hitbox, defaults) {
  const normalized = {
    width: hitbox?.width ?? defaults.width,
    height: hitbox?.height ?? defaults.height,
    offsetX: hitbox?.offsetX ?? 0,
    offsetY: hitbox?.offsetY ?? 0
  };
  if (!Number.isFinite(normalized.width) || !(normalized.width > 0)
    || !Number.isFinite(normalized.height) || !(normalized.height > 0)
    || !Number.isFinite(normalized.offsetX) || !Number.isFinite(normalized.offsetY)) {
    throw new RangeError("Collision hitboxes require positive dimensions and finite offsets.");
  }
  return normalized;
}

export function getAabb(entity, hitbox = entity.collisionHitbox) {
  const width = hitbox?.width ?? entity.width;
  const height = hitbox?.height ?? entity.height;
  const offsetX = hitbox?.offsetX ?? 0;
  const offsetY = hitbox?.offsetY ?? 0;
  const angle = entity.angle || 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const centerX = entity.x + cos * offsetX - sin * offsetY;
  const centerY = entity.y + sin * offsetX + cos * offsetY;
  const halfWidth = (Math.abs(cos) * width + Math.abs(sin) * height) / 2;
  const halfHeight = (Math.abs(sin) * width + Math.abs(cos) * height) / 2;

  return {
    left: centerX - halfWidth,
    right: centerX + halfWidth,
    top: centerY - halfHeight,
    bottom: centerY + halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2
  };
}

export function aabbIntersects(first, second) {
  return first.left < second.right
    && first.right > second.left
    && first.top < second.bottom
    && first.bottom > second.top;
}

export function getTrackWallContact(entity, hitbox, track) {
  const bounds = getAabb(entity, hitbox);
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  const nearest = track.nearestPoint(centerX, centerY);

  let radialX;
  let radialY;
  if (nearest.distance > 0) {
    radialX = (centerX - nearest.point.x) / nearest.distance;
    radialY = (centerY - nearest.point.y) / nearest.distance;
  } else {
    const tangentX = nearest.next.x - nearest.previous.x;
    const tangentY = nearest.next.y - nearest.previous.y;
    const tangentLength = Math.hypot(tangentX, tangentY);
    if (tangentLength === 0) return null;
    radialX = -tangentY / tangentLength;
    radialY = tangentX / tangentLength;
  }
  const extent = Math.abs(radialX) * bounds.width / 2
    + Math.abs(radialY) * bounds.height / 2;

  if (nearest.distance + extent < track.width / 2) return null;
  return { radialX, radialY };
}
