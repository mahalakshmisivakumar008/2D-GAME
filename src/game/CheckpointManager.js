function normalizeProgress(progress) {
  return ((progress % 1) + 1) % 1;
}

function crossedProgress(previous, current, checkpoint) {
  const from = normalizeProgress(previous);
  const to = normalizeProgress(current);
  const target = normalizeProgress(checkpoint);
  if (from === to) return false;
  return from < to
    ? target > from && target <= to
    : target > from || target <= to;
}

export class CheckpointManager {
  constructor(definitions = []) {
    if (!Array.isArray(definitions)) {
      throw new TypeError("Checkpoint definitions must be an array.");
    }

    this.checkpoints = definitions
      .map((definition) => {
        if (!definition || typeof definition.id !== "string"
          || !Number.isFinite(definition.progress)
          || definition.progress < 0 || definition.progress >= 1) {
          throw new TypeError("Each checkpoint needs an id and track progress between 0 and 1.");
        }
        return {
          id: definition.id,
          label: definition.label || definition.id,
          progress: definition.progress,
          reached: false
        };
      })
      .sort((left, right) => left.progress - right.progress);
  }

  get reachedCount() {
    return this.checkpoints.filter((checkpoint) => checkpoint.reached).length;
  }

  get nextCheckpoint() {
    return this.checkpoints.find((checkpoint) => !checkpoint.reached) || null;
  }

  hasReached(id) {
    return this.checkpoints.some((checkpoint) => checkpoint.id === id && checkpoint.reached);
  }

  update(previousProgress, currentProgress) {
    if (!Number.isFinite(previousProgress) || !Number.isFinite(currentProgress)) {
      throw new TypeError("Checkpoint progress values must be finite.");
    }

    const reached = [];
    this.checkpoints.forEach((checkpoint) => {
      if (checkpoint.reached
        || !crossedProgress(previousProgress, currentProgress, checkpoint.progress)) return;
      checkpoint.reached = true;
      reached.push(checkpoint);
    });
    return reached;
  }
}
