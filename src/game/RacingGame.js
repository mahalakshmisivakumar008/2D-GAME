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

const PLAYER_COLOR = "#d3fb64";
const RIVAL_COLORS = ["#ff715e", "#6fd5f3", "#e7a4ff"];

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
    this.tutorialStep = 0;
    this.tutorialActions = { accelerated: false, steered: false, froze: false };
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
    this.levelIndex = levelIndex;
    this.track = new Track(this.level);
    this.menuTrack = this.track;
    this.obstacleManager = new ObstacleManager(this.track, this.level.obstacles, this.assets);
    this.timeFreeze = new TimeFreeze({
      ...TIME_FREEZE_CONFIG,
      ...this.level.timeFreeze
    });
    this.freezeEffects = new FreezeEffects();
    this.freezePowerUps = new FreezePowerUpManager(this.track, this.level.freezePowerUps);
    this.damageManager = new DamageManager(this.level.damage);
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
    this.tutorialStep = 0;
    this.tutorialActions = { accelerated: false, steered: false, froze: false };
    this.changeState(this.level.tutorial ? GAME_STATES.LEVEL_INTRO : GAME_STATES.PLAYING);
  }

  update(dt, input) {
    this.screenShakeRemaining = Math.max(0, this.screenShakeRemaining - dt);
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
        this.menuIndex = (this.menuIndex + LEVELS.length - 1) % LEVELS.length;
        this.levelIndex = this.menuIndex;
      }
      if (input.wasPressed("ArrowRight", "KeyD")) {
        this.menuIndex = (this.menuIndex + 1) % LEVELS.length;
        this.levelIndex = this.menuIndex;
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
      this.updateTutorial(input, freezeEvents);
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
      if (obstacleHits > 0) {
        this.player.triggerCollisionAnimation();
        this.screenShakeRemaining = this.screenShakeDuration;
        const damage = this.damageManager.registerCollision(obstacleHits);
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
      if (this.previousProgress > total * 0.82 && playerProgress < total * 0.18) {
        this.lap += 1;
        if (this.lap > this.level.laps) {
          this.changeState(GAME_STATES.LEVEL_COMPLETE);
          return;
        }
      }
      this.previousProgress = playerProgress;

      this.rivals.forEach((rival, index) => {
        const speed = 125 + index * 9 + (index === 0 ? 8 : 0);
        rival.update(dt, input, this.track, speed * this.level.rivalPace);
      });

      if (!this.level.practice && this.raceElapsed > (this.level.timeLimit ?? 120)) {
        this.gameOverReason = "time";
        this.changeState(GAME_STATES.GAME_OVER);
      }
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
        if (this.levelIndex < LEVELS.length - 1) this.startRace(this.levelIndex + 1);
        else this.changeState(GAME_STATES.MENU);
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

  updateTutorial(input, freezeEvents) {
    if (!this.level.tutorial) return;
    this.tutorialActions.accelerated ||= input.isDown("ArrowUp", "KeyW");
    this.tutorialActions.steered ||= input.isDown(
      "ArrowLeft",
      "ArrowRight",
      "KeyA",
      "KeyD"
    );
    this.tutorialActions.froze ||= freezeEvents.activated;

    if (this.tutorialStep === 0 && this.tutorialActions.accelerated) {
      this.tutorialStep = 1;
    } else if (this.tutorialStep === 1 && this.tutorialActions.steered) {
      this.tutorialStep = 2;
    } else if (this.tutorialStep === 2 && this.tutorialActions.froze) {
      this.tutorialStep = 3;
    }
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
    this.obstacleManager?.render(renderer, this.timeFreeze.active);
    this.freezePowerUps?.render(renderer);
    this.rivals.forEach((rival) => renderer.drawCar(rival));
    renderer.drawCar(this.player);
    renderer.drawTimeFreezeEffects(this);
    if (this.debugHitboxes) renderer.drawCollisionDebug(this);
    ctx.restore();
    renderer.drawHud(this);

    if (state === GAME_STATES.LEVEL_INTRO) this.renderLevelIntro(renderer);
    if (state === GAME_STATES.PLAYING && this.level.tutorial) {
      renderer.drawTutorial(this.tutorialStep);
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
      const place = this.positionText();
      const title = this.level.practice ? "TRAINING COMPLETE" : "RACE COMPLETE";
      const result = this.level.practice ? "" : `${place} PLACE  ·  `;
      this.renderOverlay(renderer, title, `${result}ENTER / SPACE  ${this.levelIndex < LEVELS.length - 1 ? "NEXT TRACK" : "MAIN MENU"}  ·  R  REPLAY`);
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
      renderer.drawPanel(x, 310, cardWidth, 112, selected ? 0.95 : 0.76);
      ctx.save();
      ctx.strokeStyle = selected ? item.accent : "rgba(255,255,255,0.1)";
      ctx.lineWidth = selected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, 310, cardWidth, 112, 12);
      ctx.stroke();
      ctx.restore();
      renderer.drawText(`0${index + 1}`, x + 17, 332, {
        size: 12,
        align: "left",
        color: item.accent,
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      renderer.drawText(item.name, x + cardWidth / 2, 365, {
        size: 20,
        color: selected ? "#f0f3e8" : "#a8b4aa"
      });
      renderer.drawText(`${item.laps} LAPS  ·  ${item.location}`, x + cardWidth / 2, 397, {
        size: 8,
        color: "#9eaaa0",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    });

    renderer.drawText("←  →  SELECT TRACK", 500, 466, {
      size: 10,
      color: "#c5d0c5",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
    renderer.drawPanel(352, 493, 296, 50, 0.95);
    renderer.drawText("ENTER  /  SPACE  —  START RACE", 500, 518, {
      size: 13,
      color: level.accent,
      font: "'DM Mono', Consolas, monospace",
      weight: 500
    });
    renderer.drawText("OR PRESS 1 — 4 TO QUICK SELECT", 500, 565, {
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
