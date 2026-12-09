import { GAME_STATES, StateManager } from "../core/StateManager.js";
import { Car } from "./Car.js";
import { DamageManager } from "./DamageManager.js";
import { FreezeEffects } from "./FreezeEffects.js";
import { FreezePowerUpManager } from "./FreezePowerUpManager.js";
import { LEVELS } from "./levels.js";
import { ObstacleManager } from "./ObstacleManager.js";
import { TimeFreeze, TIME_FREEZE_CONFIG } from "./TimeFreeze.js";
import { Track } from "./track.js";
import { aabbIntersects, getAabb, getTrackWallContact } from "./collision.js";
import { SoundEffects } from "../audio/SoundEffects.js";
import { CheckpointManager } from "./CheckpointManager.js";
import { ProgressManager } from "./ProgressManager.js";
import { crossedProgress } from "./trackProgress.js";

const PLAYER_COLOR = "#d3fb64";
const RIVAL_COLORS = ["#ff715e", "#6fd5f3", "#e7a4ff"];
const TRAINING_OBSERVATION_DISTANCE = 130;
const TRAINING_OBSERVATION_DURATION = 0.75;
const TRAINING_SCORE_PER_HEALTH = 100;
const TRAINING_COLLISION_PENALTY = 100;

export class RacingGame {
  constructor(assets = null) {
    this.assets = assets;
    this.states = new StateManager();
    this.levelIndex = 0;
    this.menuIndex = 0;
    this.elapsed = 0;
    this.raceElapsed = 0;
    this.lap = 1;
    this.previousProgress = 0;
    this.player = null;
    this.rivals = [];
    this.obstacleManager = null;
    this.timeFreeze = null;
    this.freezeEffects = null;
    this.freezePowerUps = null;
    this.soundEffects = new SoundEffects();
    this.damageManager = null;
    this.track = null;
    this.safePlayerPose = null;
    this.gameOverReason = null;
    this.screenShakeRemaining = 0;
    this.screenShakeDuration = 0.32;
    this.menuTrack = new Track(LEVELS[0]);
    this.countdown = 0;
    this.debugHitboxes = false;
    this.debugToggleLatched = false;
    this.progressManager = new ProgressManager();
    this.checkpointManager = null;
    this.trainingState = null;
    this.trainingResult = null;
    this.challengeState = null;
    this.challengeResult = null;
    this.trainingNotice = "";
    this.trainingNoticeRemaining = 0;
    this.menuNotice = "";
    this.menuNoticeRemaining = 0;
    this.bossBarrier = null;
    this.finalVictoryRemaining = 0;
    this.changeState(GAME_STATES.MENU);
  }

  get level() {
    return LEVELS[this.levelIndex];
  }

  changeState(name) {
    this.states.change(name, {
      update: (dt, input) => this.updateState(name, dt, input),
      render: (renderer) => this.renderState(name, renderer)
    });
  }

  startRace(levelIndex = this.levelIndex) {
    if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex >= LEVELS.length) {
      throw new RangeError(`Unknown level index: ${levelIndex}`);
    }
    if (!this.progressManager.isLevelUnlocked(levelIndex)) {
      this.menuNotice = `COMPLETE LEVEL ${levelIndex} TO UNLOCK THIS TRACK`;
      this.menuNoticeRemaining = 2.5;
      return false;
    }

    this.levelIndex = levelIndex;
    this.menuIndex = levelIndex;
    this.menuNoticeRemaining = 0;
    this.track = new Track(this.level);
    this.menuTrack = this.track;
    this.obstacleManager = new ObstacleManager(this.track, this.level.obstacles, this.assets);
    this.bossBarrier = this.obstacleManager.obstacles.find((obstacle) => obstacle.bossBarrier) || null;
    this.checkpointManager = new CheckpointManager(this.level.checkpoints || []);
    this.timeFreeze = new TimeFreeze({
      ...TIME_FREEZE_CONFIG,
      ...this.level.timeFreeze
    });
    this.freezeEffects = new FreezeEffects();
    this.freezePowerUps = new FreezePowerUpManager(this.track, this.level.freezePowerUps);
    this.damageManager = new DamageManager(this.level.damage);
    this.trainingState = this.level.trainingObjectives
      ? {
        objectives: this.level.trainingObjectives.map((objective) => ({
          ...objective,
          completed: false,
          success: false
        })),
        currentIndex: 0,
        observationTime: 0,
        observationStart: this.obstacleManager.obstacles[0]
          ? {
            x: this.obstacleManager.obstacles[0].x,
            y: this.obstacleManager.obstacles[0].y
          }
          : null,
        freezeActivated: false,
        avoidClean: true
      }
      : null;
    this.trainingResult = null;
    this.challengeState = this.level.challengeSequences
      ? {
        sequences: this.level.challengeSequences.map((sequence) => ({
          ...sequence,
          completed: false,
          freezeActivated: false,
          collisions: 0,
          successful: false
        })),
        currentIndex: 0
      }
      : null;
    this.challengeResult = null;
    this.trainingNotice = "";
    this.trainingNoticeRemaining = 0;
    this.finalVictoryRemaining = 0;
    const startPosition = this.level.startPosition || { x: 290, y: 435, angle: 0 };
    this.player = new Car({
      x: startPosition.x,
      y: startPosition.y,
      angle: startPosition.angle,
      color: PLAYER_COLOR,
      name: "YOU",
      isPlayer: true,
      sprite: this.assets?.image("playerCar") || null
    });
    this.safePlayerPose = { x: this.player.x, y: this.player.y, angle: this.player.angle };
    this.gameOverReason = null;
    this.screenShakeRemaining = 0;
    this.rivals = this.level.practice ? [] : RIVAL_COLORS.map((color, index) => {
      const trackIndex = (this.track.length - 9 - index * 10) % this.track.length;
      const point = this.track.points[trackIndex];
      const next = this.track.points[(trackIndex + 1) % this.track.length];
      return new Car({
        x: point.x,
        y: point.y,
        angle: Math.atan2(next.y - point.y, next.x - point.x),
        color,
        name: `RIVAL ${index + 1}`
      });
    });
    this.elapsed = 0;
    this.raceElapsed = 0;
    this.lap = 1;
    this.countdown = this.level.practice ? 0 : 3;
    this.previousProgress = this.track.nearestPoint(this.player.x, this.player.y).index;
    this.changeState(this.level.tutorial ? GAME_STATES.LEVEL_INTRO : GAME_STATES.PLAYING);
    return true;
  }

  update(dt, input) {
    this.screenShakeRemaining = Math.max(0, this.screenShakeRemaining - dt);
    this.trainingNoticeRemaining = Math.max(0, this.trainingNoticeRemaining - dt);
    this.menuNoticeRemaining = Math.max(0, this.menuNoticeRemaining - dt);
    this.finalVictoryRemaining = Math.max(0, this.finalVictoryRemaining - dt);
    if (input.wasPressed("KeyH") && !this.debugToggleLatched) {
      this.debugHitboxes = !this.debugHitboxes;
      this.debugToggleLatched = true;
    }
    if (!input.wasPressed("KeyH") && !input.isDown("KeyH")) {
      this.debugToggleLatched = false;
    }
    if (this.states.currentName !== GAME_STATES.PAUSED) this.elapsed += dt;
    this.states.update(dt, input);
  }

  updateState(state, dt, input) {
    if (state === GAME_STATES.MENU) {
      if (input.wasPressed("ArrowLeft", "KeyA")) {
        this.moveMenuSelection(-1);
      }
      if (input.wasPressed("ArrowRight", "KeyD")) {
        this.moveMenuSelection(1);
      }
      if (input.wasPressed("Enter", "Space")) this.startRace(this.menuIndex);
      if (input.wasPressed("Digit1", "Digit2", "Digit3", "Digit4")) {
        const key = ["Digit1", "Digit2", "Digit3", "Digit4"].find((code) => input.wasPressed(code));
        this.startRace(Number(key.slice(-1)) - 1);
      }
      return;
    }

    if (state === GAME_STATES.LEVEL_INTRO) {
      if (input.wasPressed("Enter", "Space")) this.changeState(GAME_STATES.PLAYING);
      if (input.wasPressed("Escape")) this.changeState(GAME_STATES.MENU);
      return;
    }

    if (state === GAME_STATES.PLAYING) {
      if (input.wasPressed("Escape", "KeyP")) {
        this.changeState(GAME_STATES.PAUSED);
        return;
      }
      if (input.wasPressed("KeyR")) {
        this.startRace(this.levelIndex);
        return;
      }
      if (input.wasPressed("Backspace")) {
        this.resetPlayer();
        return;
      }
      if (this.countdown > 0) {
        this.countdown = Math.max(0, this.countdown - dt);
        return;
      }

      this.damageManager.update(dt);
      const freezeEvents = this.timeFreeze.update(dt, input);
      if (freezeEvents.expired) {
        this.freezeEffects.triggerExpiration(this.player.x, this.player.y);
        this.soundEffects.play("freezeExpired");
      }
      if (freezeEvents.activated) {
        this.freezeEffects.triggerActivation(this.player.x, this.player.y);
        this.soundEffects.play("freezeActivated");
      }
      this.freezeEffects.update(
        dt,
        this.timeFreeze.active,
        this.obstacleManager.obstacles
      );
      this.player.invulnerable = this.damageManager.invulnerable;
      this.player.invulnerabilityTime = this.damageManager.invulnerabilityRemaining;
      this.obstacleManager.setTimeScale(this.timeFreeze.active ? 0 : 1);
      this.raceElapsed += dt;
      this.obstacleManager.update(
        dt,
        this.track.nearestPoint(this.player.x, this.player.y).index / this.track.length
      );
      this.player.update(dt, input, this.track);
      this.obstacleManager.resolvePlayerCollision(this.player, this.track);
      const obstacleHits = this.player.collisionEvents
        .filter((event) => event.type === "obstacle").length;
      const wallHits = this.level.damageOnWallContact
        ? this.player.collisionEvents.filter((event) => event.type === "wall").length
        : 0;
      const collisionHits = obstacleHits + wallHits;
      if (collisionHits > 0) {
        this.player.triggerCollisionAnimation();
        this.screenShakeRemaining = this.screenShakeDuration;
        const damage = this.damageManager.registerCollision(collisionHits);
        if (this.trainingState) {
          if (this.currentTrainingObjective()?.id === "avoid") {
            this.trainingState.avoidClean = false;
          }
          this.setTrainingNotice(
            damage.damaged
              ? `COLLISION - ${this.damageManager.health} HEALTH LEFT`
              : "COLLISION - DRIVE CAREFULLY",
            "#ffbd72"
          );
        }
        this.player.invulnerable = this.damageManager.invulnerable;
        this.player.invulnerabilityTime = this.damageManager.invulnerabilityRemaining;
        this.repositionPlayerSafely();
        if (damage.gameOver) {
          this.gameOverReason = "damage";
          this.changeState(GAME_STATES.GAME_OVER);
          return;
        }
      } else {
        this.captureSafePlayerPose();
      }

      const collectedPowerUps = this.freezePowerUps.update(dt, this.player, this.timeFreeze);
      collectedPowerUps.forEach((pickup) => {
        this.freezeEffects.triggerPickup(pickup.x, pickup.y);
        this.soundEffects.play("powerUp");
      });

      const playerProgress = this.track.nearestPoint(this.player.x, this.player.y).index;
      const total = this.track.length;
      const previousTrackProgress = this.previousProgress / total;
      const currentTrackProgress = playerProgress / total;
      const reachedCheckpoints = this.checkpointManager.update(
        previousTrackProgress,
        currentTrackProgress,
        this.lap
      );
      reachedCheckpoints.forEach((checkpoint) => this.onCheckpoint(checkpoint));
      this.updateTrainingObjectives(dt, freezeEvents);
      this.updateChallengeProgress(
        previousTrackProgress,
        reachedCheckpoints,
        freezeEvents.activated,
        collisionHits
      );

      if (!this.level.practice && this.raceElapsed >= (this.level.timeLimit ?? 120)) {
        this.gameOverReason = "time";
        this.changeState(GAME_STATES.GAME_OVER);
        return;
      }

      const finishProgress = this.level.finishZone?.progress ?? 0;
      if (crossedProgress(previousTrackProgress, currentTrackProgress, finishProgress)) {
        this.lap += 1;
        if (this.lap > this.level.laps) {
          if (this.currentTrainingObjective()?.id === "finish") {
            this.completeTrainingObjective("finish", true);
          }
          this.completeLevel();
          this.changeState(GAME_STATES.LEVEL_COMPLETE);
          return;
        }
      }
      this.previousProgress = playerProgress;

      this.rivals.forEach((rival, index) => {
        const speed = 125 + index * 9 + (index === 0 ? 8 : 0);
        rival.update(dt, input, this.track, speed * this.level.rivalPace);
      });
      return;
    }

    if (state === GAME_STATES.PAUSED) {
      if (input.wasPressed("Escape", "KeyP", "Enter", "Space")) this.changeState(GAME_STATES.PLAYING);
      if (input.wasPressed("KeyR")) this.startRace(this.levelIndex);
      if (input.wasPressed("KeyQ")) this.changeState(GAME_STATES.MENU);
      return;
    }

    if (state === GAME_STATES.LEVEL_COMPLETE) {
      if (input.wasPressed("Enter", "Space")) {
        const canContinue = this.level.tutorial
          ? this.trainingResult?.successful
          : this.level.challengeSequences
            ? this.challengeResult?.successful
            : true;
        if (canContinue && this.levelIndex < LEVELS.length - 1) {
          this.startRace(this.levelIndex + 1);
        } else if (canContinue) {
          this.changeState(GAME_STATES.MENU);
        }
      }
      if (input.wasPressed("KeyR")) this.startRace(this.levelIndex);
      if (input.wasPressed("Escape")) this.changeState(GAME_STATES.MENU);
      return;
    }

    if (state === GAME_STATES.GAME_OVER) {
      if (input.wasPressed("Enter", "Space", "KeyR")) this.startRace(this.levelIndex);
      if (input.wasPressed("Escape")) this.changeState(GAME_STATES.MENU);
    }
  }

  moveMenuSelection(direction) {
    for (let offset = 1; offset <= LEVELS.length; offset += 1) {
      const candidate = (this.menuIndex + direction * offset + LEVELS.length * 2) % LEVELS.length;
      if (!this.progressManager.isLevelUnlocked(candidate)) continue;
      this.menuIndex = candidate;
      this.levelIndex = candidate;
      return;
    }
  }

  positionText() {
    if (!this.player || !this.track) return "1ST";
    const playerProgress = this.track.nearestPoint(this.player.x, this.player.y).index;
    const ahead = this.rivals.filter((rival) => {
      const rivalProgress = this.track.nearestPoint(rival.x, rival.y).index;
      return rivalProgress > playerProgress;
    }).length;
    const position = Math.min(4, ahead + 1);
    return `${position}${["ST", "ND", "RD", "TH"][position - 1]}`;
  }

  currentTrainingObjective() {
    return this.trainingState?.objectives[this.trainingState.currentIndex] || null;
  }

  completeTrainingObjective(id, success = true) {
    const objective = this.currentTrainingObjective();
    if (!objective || objective.id !== id) return false;
    objective.completed = true;
    objective.success = success;
    this.trainingState.currentIndex += 1;
    this.setTrainingNotice(
      success ? "TRAINING OBJECTIVE COMPLETE" : "CHECKPOINT REACHED - KEEP PRACTICING",
      success ? "#d3fb64" : "#ffbd72"
    );
    if (id === "freeze") this.trainingState.avoidClean = true;
    return true;
  }

  updateTrainingObjectives(dt, freezeEvents) {
    if (!this.trainingState) return;
    this.trainingState.freezeActivated ||= freezeEvents.activated;

    const objective = this.currentTrainingObjective();
    if (!objective) return;

    if (objective.id === "drive") return;

    if (objective.id === "observe") {
      const obstacle = this.obstacleManager.obstacles.find(
        (item) => item.active && item.type === "slidingObstacle"
      );
      const moved = obstacle && this.trainingState.observationStart
        ? Math.hypot(
          obstacle.x - this.trainingState.observationStart.x,
          obstacle.y - this.trainingState.observationStart.y
        ) >= 6
        : false;
      const nearby = obstacle
        && Math.hypot(obstacle.x - this.player.x, obstacle.y - this.player.y)
          <= TRAINING_OBSERVATION_DISTANCE;
      if (moved && nearby && obstacle.warningRemaining <= 0 && !this.timeFreeze.active) {
        this.trainingState.observationTime += dt;
      } else {
        this.trainingState.observationTime = 0;
      }
      if (this.trainingState.observationTime >= TRAINING_OBSERVATION_DURATION) {
        this.completeTrainingObjective("observe");
      }
      return;
    }

    if (objective.id === "freeze" && this.trainingState.freezeActivated) {
      this.completeTrainingObjective("freeze");
      return;
    }

  }

  onCheckpoint(checkpoint) {
    this.setTrainingNotice(`CHECKPOINT ${checkpoint.label}`, "#9deeff");
    if (checkpoint.id === "observation"
      && this.currentTrainingObjective()?.id === "drive") {
      this.completeTrainingObjective("drive");
    }
    if (checkpoint.id === "safe-return"
      && this.currentTrainingObjective()?.id === "avoid") {
      this.completeTrainingObjective("avoid", this.trainingState.avoidClean);
    }
  }

  updateChallengeProgress(progress, reachedCheckpoints, freezeActivated, collisionHits) {
    if (!this.challengeState) return;

    const sequence = this.challengeState.sequences[this.challengeState.currentIndex];
    if (sequence && (sequence.lap ?? 1) === this.lap) {
      const checkpoint = this.checkpointManager.checkpoints.find(
        (item) => item.id === sequence.checkpointId
      );
      if (!checkpoint) {
        throw new Error(`Challenge sequence ${sequence.id} has no matching checkpoint.`);
      }
      if (progress >= sequence.startProgress && progress < checkpoint.progress) {
        sequence.collisions += collisionHits;
        if (freezeActivated) {
          sequence.freezeActivated = true;
          this.setTrainingNotice(`TIME FREEZE LOGGED · ${sequence.label}`, "#62dfff");
        }
      }
    }

    reachedCheckpoints.forEach((checkpoint) => {
      const sequenceIndex = this.challengeState.sequences.findIndex(
        (item) => item.checkpointId === checkpoint.id
          && (item.lap ?? 1) === checkpoint.lap
      );
      if (sequenceIndex < 0) return;

      const completedSequence = this.challengeState.sequences[sequenceIndex];
      if (completedSequence.completed) return;
      completedSequence.completed = true;
      completedSequence.successful = completedSequence.requiresFreeze === false
        || completedSequence.freezeActivated;
      this.challengeState.currentIndex = Math.max(
        this.challengeState.currentIndex,
        sequenceIndex + 1
      );
      const stateText = completedSequence.successful ? "SEQUENCE CLEAR" : "FREEZE MISSED";
      this.setTrainingNotice(
        `${stateText} · ${completedSequence.label}`,
        completedSequence.successful ? "#d3fb64" : "#ffbd72"
      );
    });

    if (this.challengeState.currentIndex === this.challengeState.sequences.length
      && this.challengeState.sequences.every((item) => item.successful)) {
      this.setTrainingNotice("ALL SEQUENCES CLEAR · REACH THE FINISH", "#d3fb64");
    }
  }

  setTrainingNotice(text, color) {
    this.trainingNotice = { text, color };
    this.trainingNoticeRemaining = 2;
  }

  getTrainingScore() {
    if (!this.trainingState || !this.damageManager) return 0;
    const objectivePoints = this.trainingState.objectives.reduce(
      (total, objective) => total + (objective.completed && objective.success ? objective.points : 0),
      0
    );
    const healthPoints = Math.ceil(this.damageManager.health * TRAINING_SCORE_PER_HEALTH);
    const startingHealthPoints = Math.ceil(this.damageManager.maxHealth * TRAINING_SCORE_PER_HEALTH);
    const collisionPenalty = this.damageManager.collisionCount * TRAINING_COLLISION_PENALTY;
    return Math.max(0, objectivePoints + healthPoints - startingHealthPoints - collisionPenalty);
  }

  getChallengeScoreBreakdown() {
    const sequences = this.challengeState.sequences;
    const sequencePoints = sequences.reduce(
      (total, sequence) => total + (sequence.successful
        ? Math.round(sequence.points * (sequence.multiplier ?? 1))
        : 0),
      0
    );
    const cleanSequenceBonus = sequences.reduce(
      (total, sequence) => total + (sequence.successful && sequence.collisions === 0
        ? Math.round(100 * (sequence.multiplier ?? 1))
        : 0),
      0
    );
    const checkpointPoints = sequences.reduce(
      (total, sequence) => total + (sequence.completed
        ? Math.round(50 * (sequence.multiplier ?? 1))
        : 0),
      0
    );
    const healthPoints = this.damageManager.health * 100;
    const timeBonus = Math.floor(
      Math.max(0, (this.level.timeLimit ?? 120) - this.raceElapsed) * 2
    );
    const collisionPenalty = this.damageManager.collisionCount * 150;
    const score = Math.max(
      0,
      sequencePoints + cleanSequenceBonus + checkpointPoints + healthPoints + timeBonus
        - collisionPenalty
    );
    return {
      score,
      sequencePoints,
      cleanSequenceBonus,
      checkpointPoints,
      healthPoints,
      timeBonus,
      collisionPenalty
    };
  }

  completeChallengeLevel() {
    const sequences = this.challengeState.sequences.map((sequence) => ({ ...sequence }));
    const successful = sequences.every(
      (sequence) => sequence.completed && sequence.successful
    ) && this.damageManager.health > 0
      && this.raceElapsed <= (this.level.timeLimit ?? 120);
    const scoreDetails = this.getChallengeScoreBreakdown();
    const thresholds = this.level.starThresholds || { three: 1900, two: 1500 };
    const stars = successful
      ? scoreDetails.score >= thresholds.three ? 3 : scoreDetails.score >= thresholds.two ? 2 : 1
      : 0;
    this.challengeResult = {
      successful,
      ...scoreDetails,
      stars,
      achievementStatus: successful
        ? stars === 3 ? "NEON LEGEND" : stars === 2 ? "BARRIER BREAKER" : "FINISHER"
        : "NOT EARNED",
      health: this.damageManager.health,
      maxHealth: this.damageManager.maxHealth,
      collisions: this.damageManager.collisionCount,
      freezeCharges: this.timeFreeze.charges,
      maxFreezeCharges: this.timeFreeze.maxCharges,
      elapsed: this.raceElapsed,
      timeLimit: this.level.timeLimit,
      sequences
    };
    this.obstacleManager.setTimeScale(0);
    this.finalVictoryRemaining = successful && this.level.finalChallenge ? 2.8 : 0;
    if (successful) {
      this.progressManager.recordLevelCompletion(this.levelIndex, this.challengeResult);
    }
    const retryNotice = this.levelIndex < LEVELS.length - 1
      ? `SEQUENCES INCOMPLETE - REPLAY TO UNLOCK LEVEL ${this.levelIndex + 2}`
      : "SEQUENCES INCOMPLETE - REPLAY THE FINAL CHALLENGE";
    this.setTrainingNotice(
      successful ? "CHALLENGE COMPLETE" : retryNotice,
      successful ? "#d3fb64" : "#ffbd72"
    );
  }

  completeLevel() {
    if (this.challengeState) {
      this.completeChallengeLevel();
      return;
    }
    if (!this.trainingState) {
      const healthScore = this.damageManager.health / this.damageManager.maxHealth * 1000;
      const score = Math.max(
        0,
        Math.round(healthScore
          - this.damageManager.collisionCount * TRAINING_COLLISION_PENALTY)
      );
      const stars = score >= 800 ? 3 : score >= 500 ? 2 : 1;
      this.progressManager.recordLevelCompletion(this.levelIndex, {
        successful: this.damageManager.health > 0,
        score,
        stars
      });
      return;
    }
    const objectives = this.trainingState.objectives.map((objective) => ({ ...objective }));
    const successful = objectives.every((objective) => objective.completed && objective.success)
      && this.damageManager.health > 0;
    const score = this.getTrainingScore();
    const stars = successful
      ? score >= 950 ? 3 : score >= 750 ? 2 : 1
      : 0;
    this.trainingResult = {
      successful,
      score,
      stars,
      health: this.damageManager.health,
      maxHealth: this.damageManager.maxHealth,
      collisions: this.damageManager.collisionCount,
      checkpoints: this.checkpointManager.reachedCount,
      totalCheckpoints: this.checkpointManager.checkpoints.length,
      objectives
    };
    if (successful) this.progressManager.recordLevelCompletion(this.levelIndex, this.trainingResult);
    this.setTrainingNotice(
      successful ? "TRAINING COMPLETE" : "TRAINING INCOMPLETE - RETRY TO UNLOCK THE NEXT LEVEL",
      successful ? "#d3fb64" : "#ffbd72"
    );
  }

  resetPlayer() {
    if (!this.player || !this.track) return;
    this.player.reset();
    this.safePlayerPose = { x: this.player.x, y: this.player.y, angle: this.player.angle };
    this.previousProgress = this.track.nearestPoint(this.player.x, this.player.y).index;
  }

  isSafePlayerPose(pose) {
    const candidate = {
      x: pose.x,
      y: pose.y,
      angle: pose.angle,
      collisionHitbox: this.player.collisionHitbox
    };
    if (getTrackWallContact(candidate, candidate.collisionHitbox, this.track)) return false;
    const bounds = getAabb(candidate);
    return this.obstacleManager.obstacles.every(
      (obstacle) => !obstacle.active || !aabbIntersects(bounds, getAabb(obstacle))
    );
  }

  captureSafePlayerPose() {
    if (this.player.collisionState.wall || this.player.collisionState.obstacleIds.length > 0) return;
    this.safePlayerPose = { x: this.player.x, y: this.player.y, angle: this.player.angle };
  }

  repositionPlayerSafely() {
    let safePose = this.safePlayerPose && this.isSafePlayerPose(this.safePlayerPose)
      ? { ...this.safePlayerPose }
      : null;

    if (!safePose) {
      const nearestIndex = this.track.nearestPoint(this.player.x, this.player.y).index;
      for (let distance = 0; distance < this.track.length && !safePose; distance += 1) {
        const offsets = distance === 0 ? [0] : [-distance, distance];
        for (const offset of offsets) {
          const index = (nearestIndex + offset + this.track.length) % this.track.length;
          const point = this.track.points[index];
          const next = this.track.points[(index + 1) % this.track.length];
          const pose = {
            x: point.x,
            y: point.y,
            angle: Math.atan2(next.y - point.y, next.x - point.x)
          };
          if (this.isSafePlayerPose(pose)) {
            safePose = pose;
            break;
          }
        }
      }
    }

    if (!safePose) return;
    this.player.x = safePose.x;
    this.player.y = safePose.y;
    this.player.angle = safePose.angle;
    this.player.speed = 0;
    this.player.velocityX = 0;
    this.player.velocityY = 0;
    this.player.collisionState = { wall: false, obstacleIds: [] };
    this.safePlayerPose = { ...safePose };
  }

  render(renderer) {
    this.states.render(renderer);
  }

  renderState(state, renderer) {
    if (state === GAME_STATES.MENU) {
      this.renderMenu(renderer);
      return;
    }

    const { ctx } = renderer;
    ctx.save();
    if (this.screenShakeRemaining > 0) {
      const shake = 8 * this.screenShakeRemaining / this.screenShakeDuration;
      ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    }
    renderer.drawTrack(this.track, this.elapsed);
    renderer.drawCheckpointMarkers(this.track, this.checkpointManager, this.lap);
    this.obstacleManager?.render(renderer, this.timeFreeze.active);
    this.freezePowerUps?.render(renderer);
    this.rivals.forEach((rival) => renderer.drawCar(rival));
    renderer.drawCar(this.player);
    renderer.drawTimeFreezeEffects(this);
    if (this.debugHitboxes) renderer.drawCollisionDebug(this);
    ctx.restore();
    renderer.drawHud(this);

    if (state === GAME_STATES.LEVEL_INTRO) this.renderLevelIntro(renderer);
    if (state === GAME_STATES.PLAYING && this.trainingState) {
      renderer.drawTrainingObjective(
        this.trainingState,
        this.checkpointManager,
        this.getTrainingScore()
      );
    }
    if (state === GAME_STATES.PLAYING && this.challengeState) {
      renderer.drawChallengeSequence(this.challengeState, this.lap, this.level.laps);
      if (this.bossBarrier) renderer.drawBossBarrierStatus(this.bossBarrier);
    }
    if (this.trainingNoticeRemaining > 0) {
      renderer.drawTrainingNotice(this.trainingNotice, this.trainingNoticeRemaining);
    }
    if (state === GAME_STATES.PLAYING && this.countdown > 0) {
      const number = Math.ceil(this.countdown);
      renderer.drawText(String(number), 500, 285, {
        size: 78,
        color: this.level.accent,
        shadow: this.level.accent,
        shadowBlur: 24
      });
    }
    if (state === GAME_STATES.PAUSED) this.renderOverlay(renderer, "PAUSED", "ESC / ENTER  RESUME     ·     R  RESTART     ·     Q  MENU");
    if (state === GAME_STATES.LEVEL_COMPLETE) {
      if (this.trainingResult) {
        renderer.drawTrainingResults(
          this.trainingResult,
          this.progressManager.getRecord(this.levelIndex)
        );
      } else if (this.challengeResult) {
        renderer.drawChallengeResults(
          this.challengeResult,
          this.progressManager.getRecord(this.levelIndex),
          this.level,
          this.levelIndex,
          this.finalVictoryRemaining
        );
      } else {
        const place = this.positionText();
        this.renderOverlay(renderer, "RACE COMPLETE", `${place} PLACE  ·  ENTER / SPACE  ${this.levelIndex < LEVELS.length - 1 ? "NEXT TRACK" : "MAIN MENU"}  ·  R  REPLAY`);
      }
    }
    if (state === GAME_STATES.GAME_OVER) {
      const title = this.gameOverReason === "damage" ? "KART WRECKED" : "TIME EXPIRED";
      this.renderOverlay(renderer, title, "ENTER / R  TRY AGAIN     ·     ESC  TRACK SELECT");
    }
  }

  renderMenu(renderer) {
    const { ctx } = renderer;
    const level = this.level;
    if (this.menuTrack.level !== level) this.menuTrack = new Track(level);
    renderer.drawTrack(this.menuTrack, this.elapsed);

    ctx.save();
    ctx.fillStyle = "rgba(12, 18, 19, 0.66)";
    ctx.fillRect(0, 0, 1000, 600);
    ctx.restore();

    renderer.drawText("NEON", 500, 127, { size: 74, weight: 900, color: "#f0f3e8" });
    renderer.drawText("APEX", 500, 193, { size: 66, weight: 900, color: level.accent, shadow: level.accent, shadowBlur: 20 });
    renderer.drawText("PICK A TRACK  ·  LIGHT UP THE GRID", 500, 238, {
      size: 12,
      color: "#c5d0c5",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });

    const cardWidth = 192;
    const gap = 15;
    const startX = (1000 - (cardWidth * LEVELS.length + gap * (LEVELS.length - 1))) / 2;
    LEVELS.forEach((item, index) => {
      const x = startX + index * (cardWidth + gap);
      const selected = index === this.menuIndex;
      const unlocked = this.progressManager.isLevelUnlocked(index);
      const record = this.progressManager.getRecord(index);
      renderer.drawPanel(x, 310, cardWidth, 112, selected ? 0.95 : 0.76);
      ctx.save();
      ctx.strokeStyle = selected && unlocked ? item.accent : "rgba(255,255,255,0.1)";
      ctx.lineWidth = selected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, 310, cardWidth, 112, 12);
      ctx.stroke();
      ctx.restore();
      renderer.drawText(`0${index + 1}`, x + 17, 332, {
        size: 12,
        align: "left",
        color: unlocked ? item.accent : "#6f7a72",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      renderer.drawText(item.name, x + cardWidth / 2, 365, {
        size: item.name.length > 18 ? 14 : 20,
        color: unlocked && selected ? "#f0f3e8" : "#77837a"
      });
      renderer.drawText(`${item.laps} LAPS  ·  ${item.location}`, x + cardWidth / 2, 397, {
        size: 8,
        color: unlocked ? "#9eaaa0" : "#68736b",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      renderer.drawText(
        !unlocked ? "LOCKED" : record ? `BEST ${record.bestScore}  ·  ${record.stars} STARS` : "AVAILABLE",
        x + cardWidth / 2,
        412,
        {
          size: 7,
          color: unlocked ? item.accent : "#ffbd72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
    });

    if (this.menuNoticeRemaining > 0) {
      renderer.drawText(this.menuNotice, 500, 445, {
        size: 9,
        color: "#ffbd72",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
    }
    renderer.drawText("←  →  SELECT TRACK", 500, 466, {
      size: 10,
      color: "#c5d0c5",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawPanel(352, 493, 296, 50, 0.95);
    renderer.drawText(`ENTER  /  SPACE  —  START ${level.tutorial ? "TRAINING" : "RACE"}`, 500, 518, {
      size: 13,
      color: level.accent,
      font: "'DM Mono', Consolas, monospace",
      weight: 500
    });
    renderer.drawText("1 — 4  SELECT UNLOCKED TRACKS  ·  COMPLETE LEVELS TO UNLOCK MORE", 500, 565, {
      size: 9,
      color: "#a9b5aa",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
  }

  renderOverlay(renderer, title, hint) {
    const { ctx } = renderer;
    ctx.save();
    ctx.fillStyle = "rgba(10, 15, 16, 0.68)";
    ctx.fillRect(0, 0, 1000, 600);
    ctx.restore();
    renderer.drawPanel(210, 218, 580, 164, 0.96);
    renderer.drawText(title, 500, 270, {
      size: 42,
      color: this.level.accent
    });
    renderer.drawText(hint, 500, 326, {
      size: 10,
      color: "#d3ddd2",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    if (this.states.currentName === GAME_STATES.LEVEL_COMPLETE && !this.level.practice) {
      renderer.drawText(`FINISH TIME  ${this.formatTime(this.raceElapsed)}`, 500, 352, {
        size: 11,
        color: "#aab7ac",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }
  }

  renderLevelIntro(renderer) {
    const { ctx } = renderer;
    ctx.save();
    ctx.fillStyle = "rgba(10, 15, 16, 0.66)";
    ctx.fillRect(0, 0, 1000, 600);
    ctx.restore();
    renderer.drawPanel(205, 166, 590, 268, 0.97);
    renderer.drawText("BEGINNER TRAINING ROAD", 500, 209, {
      size: 37,
      color: this.level.accent
    });
    renderer.drawText("PRACTICE AT YOUR OWN PACE  ·  NO TIMER", 500, 252, {
      size: 12,
      color: "#dce5d2",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawText("ONE LAP  ·  TWO SLOW HAZARDS  ·  WIDE ROAD", 500, 291, {
      size: 11,
      color: "#b8c2b9",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawText("3 HEALTH POINTS  ·  FREEZE 5S / 3S COOLDOWN  ·  UNLIMITED USES", 500, 316, {
      size: 11,
      color: "#b8c2b9",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawText("W / UP  ACCELERATE     ·     A / D  STEER", 500, 348, {
      size: 11,
      color: "#dce5d2",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawText("SPACE  FREEZE OBSTACLES     ·     SHIFT  HANDBRAKE", 500, 374, {
      size: 10,
      color: "#dce5d2",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawText("ENTER / SPACE  —  START TRAINING", 500, 410, {
      size: 14,
      color: this.level.accent,
      font: "'DM Mono', Consolas, monospace",
      weight: 500
    });
  }

  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = (seconds % 60).toFixed(2).padStart(5, "0");
    return `${String(minutes).padStart(2, "0")}:${remainder}`;
  }
}
