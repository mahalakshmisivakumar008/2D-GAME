import { crossedProgress } from "./trackProgress.js";

export class CheckpointManager {
  constructor(definitions = []) {
    if (!Array.isArray(definitions)) {
      throw new TypeError("Checkpoint definitions must be an array.");
    }

    this.checkpoints = definitions
      .map((definition) => {
        if (!definition || typeof definition.id !== "string"
          || !Number.isFinite(definition.progress)
          || definition.progress < 0 || definition.progress >= 1
          || !Number.isInteger(definition.lap ?? 1)
          || (definition.lap ?? 1) < 1) {
          throw new TypeError("Each checkpoint needs an id, valid track progress, and a positive lap number.");
        }
        return {
          id: definition.id,
          label: definition.label || definition.id,
          progress: definition.progress,
          lap: definition.lap ?? 1,
          reached: false
        };
      })
      .sort((left, right) => left.lap - right.lap || left.progress - right.progress);
  }

  get reachedCount() {
    return this.checkpoints.filter((checkpoint) => checkpoint.reached).length;
  }

  get nextCheckpoint() {
    return this.checkpoints.find((checkpoint) => !checkpoint.reached) || null;
  }

  nextCheckpointForLap(lap) {
    return this.checkpoints.find(
      (checkpoint) => checkpoint.lap === lap && !checkpoint.reached
    ) || null;
  }

  hasReached(id) {
    return this.checkpoints.some((checkpoint) => checkpoint.id === id && checkpoint.reached);
  }

  update(previousProgress, currentProgress, lap = 1) {
    if (!Number.isFinite(previousProgress) || !Number.isFinite(currentProgress)) {
      throw new TypeError("Checkpoint progress values must be finite.");
    }
    if (!Number.isInteger(lap) || lap < 1) {
      throw new RangeError("Checkpoint update requires a positive lap number.");
    }

    const reached = [];
    this.checkpoints.forEach((checkpoint) => {
      if (checkpoint.reached || checkpoint.lap !== lap
        || !crossedProgress(previousProgress, currentProgress, checkpoint.progress)) return;
      checkpoint.reached = true;
      reached.push(checkpoint);
    });
    return reached;
  }
}
