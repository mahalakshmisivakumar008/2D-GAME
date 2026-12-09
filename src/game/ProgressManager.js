const STORAGE_KEY = "neon-apex-progress";
const STORAGE_VERSION = 1;

function createEmptyProgress() {
  return {
    version: STORAGE_VERSION,
    highestUnlockedLevel: 0,
    records: {}
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export class ProgressManager {
  constructor(storage = globalThis.localStorage) {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      throw new Error("Neon Apex requires browser storage to save level progress.");
    }

    this.storage = storage;
    this.data = this.load();
  }

  load() {
    const serialized = this.storage.getItem(STORAGE_KEY);
    if (serialized === null) return createEmptyProgress();

    let data;
    try {
      data = JSON.parse(serialized);
    } catch (error) {
      throw new Error(`Saved Neon Apex progress is invalid JSON: ${error.message}`);
    }

    if (!isRecord(data)
      || data.version !== STORAGE_VERSION
      || !Number.isInteger(data.highestUnlockedLevel)
      || data.highestUnlockedLevel < 0
      || !isRecord(data.records)) {
      throw new Error("Saved Neon Apex progress has an unsupported or invalid format.");
    }

    Object.entries(data.records).forEach(([levelIndex, record]) => {
      if (!/^\d+$/.test(levelIndex)
        || !isRecord(record)
        || record.completed !== true
        || !Number.isInteger(record.bestScore)
        || record.bestScore < 0
        || !Number.isInteger(record.stars)
        || record.stars < 1
        || record.stars > 3) {
        throw new Error(`Saved Neon Apex progress contains an invalid record for level ${levelIndex}.`);
      }
    });

    return data;
  }

  isLevelUnlocked(levelIndex) {
    return Number.isInteger(levelIndex)
      && levelIndex >= 0
      && levelIndex <= this.data.highestUnlockedLevel;
  }

  getRecord(levelIndex) {
    const record = this.data.records[levelIndex];
    return record ? { ...record } : null;
  }

  recordLevelCompletion(levelIndex, result) {
    if (!Number.isInteger(levelIndex) || levelIndex < 0
      || !result || result.successful !== true
      || !Number.isInteger(result.score) || result.score < 0
      || !Number.isInteger(result.stars) || result.stars < 1 || result.stars > 3) {
      throw new TypeError("Only successful level results with a score and star rating can be saved.");
    }

    const previous = this.data.records[levelIndex];
    const records = {
      ...this.data.records,
      [levelIndex]: {
        completed: true,
        bestScore: Math.max(previous?.bestScore ?? 0, result.score),
        stars: Math.max(previous?.stars ?? 0, result.stars)
      }
    };
    const nextData = {
      version: STORAGE_VERSION,
      highestUnlockedLevel: Math.max(this.data.highestUnlockedLevel, levelIndex + 1),
      records
    };
    this.storage.setItem(STORAGE_KEY, JSON.stringify(nextData));
    this.data = nextData;
    return this.getRecord(levelIndex);
  }
}
