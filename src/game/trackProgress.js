function normalizeProgress(progress) {
  return ((progress % 1) + 1) % 1;
}

export function crossedProgress(previous, current, target) {
  const from = normalizeProgress(previous);
  const to = normalizeProgress(current);
  const checkpoint = normalizeProgress(target);
  if (from === to) return false;

  let delta = to - from;
  if (delta > 0.5) delta -= 1;
  else if (delta < -0.5) delta += 1;
  if (delta <= 0) return false;

  return from < to
    ? checkpoint > from && checkpoint <= to
    : checkpoint > from || checkpoint <= to;
}
