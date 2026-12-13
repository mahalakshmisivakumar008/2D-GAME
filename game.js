(function () {
"use strict";

const __bundleFactories = Object.create(null);
const __bundleCache = Object.create(null);

function __bundleRequire(id) {
  if (__bundleCache[id]) return __bundleCache[id];
  const factory = __bundleFactories[id];
  if (!factory) throw new Error(`Unknown bundled module: ${id}`);
  const moduleExports = Object.create(null);
  __bundleCache[id] = moduleExports;
  factory(moduleExports);
  return moduleExports;
}

__bundleFactories["src/audio/SoundEffects.js"] = function (__bundleExports) {
  const SOUND_STORAGE_KEY = "neon-apex-sound";
  const SOUND_SEQUENCES = {
    freezeActivated: [420, 620, 920],
    freezeExpired: [820, 560, 360],
    powerUp: [580, 820, 1120]
  };

  class SoundEffects {
    constructor(storage = globalThis.localStorage) {
      if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
        throw new Error("Neon Apex requires browser storage for sound settings.");
      }
      const savedSetting = storage.getItem(SOUND_STORAGE_KEY);
      if (savedSetting !== null && savedSetting !== "on" && savedSetting !== "off") {
        throw new Error("Saved Neon Apex sound setting is invalid.");
      }

      this.storage = storage;
      this.enabled = savedSetting !== "off";
      this.context = null;
    }

    setEnabled(enabled) {
      if (typeof enabled !== "boolean") {
        throw new TypeError("Sound setting must be a boolean.");
      }
      this.storage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
      this.enabled = enabled;
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    play(name) {
      if (!this.enabled) return false;
      const frequencies = SOUND_SEQUENCES[name];
      if (!frequencies) throw new Error(`Unknown sound effect: ${name}`);

      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      if (!this.context) this.context = new AudioContext();

      const playSequence = () => {
        const start = this.context.currentTime;
        frequencies.forEach((frequency, index) => {
          const noteStart = start + index * 0.075;
          const oscillator = this.context.createOscillator();
          const envelope = this.context.createGain();
          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(frequency, noteStart);
          envelope.gain.setValueAtTime(0.0001, noteStart);
          envelope.gain.exponentialRampToValueAtTime(0.09, noteStart + 0.012);
          envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.12);
          oscillator.connect(envelope);
          envelope.connect(this.context.destination);
          oscillator.start(noteStart);
          oscillator.stop(noteStart + 0.125);
        });
      };

      if (this.context.state === "suspended") {
        this.context.resume().then(playSequence).catch((error) => {
          console.error("Unable to resume audio for game sound effects.", error);
        });
      } else {
        playSequence();
      }
      return true;
    }
  }

  Object.assign(__bundleExports, { SoundEffects });
};

__bundleFactories["src/core/AssetLoader.js"] = function (__bundleExports) {
  class AssetLoader {
    constructor() {
      this.images = new Map();
    }

    async load(manifest = {}) {
      const entries = Object.entries(manifest);
      await Promise.all(entries.map(async ([name, source]) => {
        this.images.set(name, await this.loadImage(source));
      }));
      return this;
    }

    loadImage(source) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Unable to load image asset: ${source}`));
        image.src = source;
      });
    }

    image(name) {
      return this.images.get(name);
    }
  }

  Object.assign(__bundleExports, { AssetLoader });
};

__bundleFactories["src/core/Engine.js"] = function (__bundleExports) {
  const { InputManager } = __bundleRequire("src/core/InputManager.js");
  const { Renderer } = __bundleRequire("src/rendering/Renderer.js");
  class Engine {
    constructor(canvas, game, assets) {
      this.canvas = canvas;
      this.game = game;
      this.assets = assets;
      this.input = new InputManager(canvas);
      this.renderer = new Renderer(canvas, assets);
      this.running = false;
      this.lastTime = 0;
      this.accumulator = 0;
      this.fixedTimeStep = 1 / 60;
      this.maxFrameDelta = 0.1;
      this.maxUpdatesPerFrame = 5;
      this.frameRequest = 0;
      this.handleOrientationChange = () => this.resize();

      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
      window.addEventListener("orientationchange", this.handleOrientationChange);
      this.resize();
    }

    resize() {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(1000 * pixelRatio);
      const height = Math.round(600 * pixelRatio);
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.renderer.setPixelRatio(pixelRatio);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.accumulator = 0;
      this.frameRequest = requestAnimationFrame((time) => this.frame(time));
    }

    frame(time) {
      if (!this.running) return;
      const dt = Math.min(Math.max((time - this.lastTime) / 1000, 0), this.maxFrameDelta);
      this.lastTime = time;
      this.accumulator = Math.min(
        this.accumulator + dt,
        this.fixedTimeStep * this.maxUpdatesPerFrame
      );
      let updateCount = 0;
      while (this.accumulator >= this.fixedTimeStep && updateCount < this.maxUpdatesPerFrame) {
        this.game.update(this.fixedTimeStep, this.input);
        this.input.endFrame();
        this.accumulator -= this.fixedTimeStep;
        updateCount += 1;
      }
      this.renderer.beginFrame();
      this.game.render(this.renderer);
      this.frameRequest = requestAnimationFrame((nextTime) => this.frame(nextTime));
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.frameRequest);
      this.resizeObserver.disconnect();
      window.removeEventListener("orientationchange", this.handleOrientationChange);
      this.input.destroy();
    }
  }

  Object.assign(__bundleExports, { Engine });
};

__bundleFactories["src/core/InputManager.js"] = function (__bundleExports) {
  const PREVENT_DEFAULT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "Backspace",
    "Space"
  ]);

  class InputManager {
    constructor(target) {
      this.keysDown = new Set();
      this.keysPressed = new Set();
      this.target = target;
      this.pointerX = -1;
      this.pointerY = -1;
      this.pointerPressed = false;

      this.handleKeyDown = (event) => {
        if (PREVENT_DEFAULT_KEYS.has(event.code)) event.preventDefault();
        if (!this.keysDown.has(event.code)) this.keysPressed.add(event.code);
        this.keysDown.add(event.code);
      };

      this.handleKeyUp = (event) => {
        this.keysDown.delete(event.code);
      };

      this.handleBlur = () => {
        this.keysDown.clear();
        this.keysPressed.clear();
        this.pointerPressed = false;
      };
      this.updatePointer = (event) => {
        const bounds = this.target.getBoundingClientRect();
        if (bounds.width <= 0 || bounds.height <= 0) return;
        this.pointerX = (event.clientX - bounds.left) * 1000 / bounds.width;
        this.pointerY = (event.clientY - bounds.top) * 600 / bounds.height;
      };
      this.handlePointerMove = (event) => this.updatePointer(event);
      this.handlePointerDown = (event) => {
        this.updatePointer(event);
        this.pointerPressed = true;
        this.target.focus();
      };

      window.addEventListener("keydown", this.handleKeyDown);
      window.addEventListener("keyup", this.handleKeyUp);
      window.addEventListener("blur", this.handleBlur);
      this.target.addEventListener("pointermove", this.handlePointerMove);
      this.target.addEventListener("pointerdown", this.handlePointerDown);
    }

    isDown(...codes) {
      return codes.some((code) => this.keysDown.has(code));
    }

    wasPressed(...codes) {
      return codes.some((code) => this.keysPressed.has(code));
    }

    pointerWasPressed(x, y, width, height) {
      return this.pointerPressed
        && this.pointerX >= x && this.pointerX <= x + width
        && this.pointerY >= y && this.pointerY <= y + height;
    }

    endFrame() {
      this.keysPressed.clear();
      this.pointerPressed = false;
    }

    destroy() {
      window.removeEventListener("keydown", this.handleKeyDown);
      window.removeEventListener("keyup", this.handleKeyUp);
      window.removeEventListener("blur", this.handleBlur);
      this.target.removeEventListener("pointermove", this.handlePointerMove);
      this.target.removeEventListener("pointerdown", this.handlePointerDown);
    }
  }

  Object.assign(__bundleExports, { InputManager });
};

__bundleFactories["src/core/StateManager.js"] = function (__bundleExports) {
  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    LEVEL_INTRO: "LEVEL_INTRO",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
    LEVEL_COMPLETE: "LEVEL_COMPLETE"
  });

  class StateManager {
    constructor() {
      this.current = null;
      this.currentName = "";
    }

    change(name, state) {
      this.current?.exit?.();
      this.current = state;
      this.currentName = name;
      this.current.enter?.();
    }

    update(dt, input) {
      this.current?.update?.(dt, input);
    }

    render(renderer) {
      this.current?.render?.(renderer);
    }
  }

  Object.assign(__bundleExports, { GAME_STATES, StateManager });
};

__bundleFactories["src/game/Car.js"] = function (__bundleExports) {
  const { normalizeHitbox } = __bundleRequire("src/game/collision.js");
  const PLAYER_ROAD_MARGIN = 8;
  const MAX_TIRE_PARTICLES = 48;
  const MAX_COLLISION_PARTICLES = 48;
  const MAX_PHYSICS_STEP = 1 / 60;

  function approach(current, target, rate, dt) {
    return current + (target - current) * (1 - Math.exp(-rate * dt));
  }

  class Car {
    constructor({
      x,
      y,
      angle,
      color,
      name,
      isPlayer = false,
      sprite = null,
      collisionHitbox = null
    }) {
      this.startPose = { x, y, angle };
      this.color = color;
      this.name = name;
      this.isPlayer = isPlayer;
      this.sprite = sprite;
      this.collisionHitbox = normalizeHitbox(collisionHitbox, { width: 36, height: 18 });
      this.particles = [];
      this.reset();
    }

    reset() {
      this.x = this.startPose.x;
      this.y = this.startPose.y;
      this.angle = this.startPose.angle;
      this.speed = 0;
      this.velocityX = 0;
      this.velocityY = 0;
      this.steerVisual = 0;
      this.turnLean = 0;
      this.engineGlow = 0;
      this.brakeGlow = 0;
      this.collisionState = { wall: false, obstacleIds: [] };
      this.collisionEvents = [];
      this.collisionParticles = [];
      this.collisionAnimationTime = 0;
      this.collisionAnimationOrigin = { x: this.x, y: this.y };
      this.invulnerable = false;
      this.invulnerabilityTime = 0;
      this.particles.length = 0;
      this.particleTimer = 0;
    }

    update(dt, input, track, rivalSpeed = 0) {
      this.updateCollisionEffects(dt);
      if (!this.isPlayer) {
        this.speed = rivalSpeed;
        const road = track.nearestPoint(this.x, this.y);
        const target = track.points[(road.index + 12) % track.length];
        const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
        const angleDifference = Math.atan2(
          Math.sin(targetAngle - this.angle),
          Math.cos(targetAngle - this.angle)
        );
        this.angle += Math.max(-2.8 * dt, Math.min(2.8 * dt, angleDifference));
        this.velocityX = Math.cos(this.angle) * this.speed;
        this.velocityY = Math.sin(this.angle) * this.speed;
        this.x += this.velocityX * dt;
        this.y += this.velocityY * dt;
        return;
      }

      const stepCount = Math.max(1, Math.ceil(dt / MAX_PHYSICS_STEP));
      const stepDuration = dt / stepCount;
      for (let step = 0; step < stepCount; step += 1) {
        this.updatePlayer(stepDuration, input, track);
      }
    }

    updatePlayer(dt, input, track) {
      const accelerate = input.isDown("ArrowUp", "KeyW");
      const brake = input.isDown("ArrowDown", "KeyS");
      const left = input.isDown("ArrowLeft", "KeyA");
      const right = input.isDown("ArrowRight", "KeyD");
      const handbrake = input.isDown("ShiftLeft", "ShiftRight");
      const steering = Number(right) - Number(left);
      const road = track.nearestPoint(this.x, this.y);
      const onRoad = road.distance <= track.width * 0.5;
      const roadGrip = track.level.grip * (onRoad ? 1 : 0.48);
      const maxSpeed = onRoad ? 270 : 115;

      if (brake) {
        this.speed = this.speed > 0
          ? Math.max(0, this.speed - 500 * dt)
          : Math.max(-65, this.speed - 180 * dt);
      } else if (accelerate) {
        this.speed += (onRoad ? 270 : 120) * dt;
      } else {
        this.speed *= Math.exp(-(handbrake ? 1.8 : 0.42) * dt);
      }
      this.speed = Math.max(-65, Math.min(this.speed, maxSpeed));

      const speedRatio = Math.min(Math.abs(this.speed) / maxSpeed, 1);
      const steeringSensitivity = 2.15 * (0.32 + speedRatio * 0.68) * roadGrip;
      const handbrakeSteering = handbrake ? 1.2 : 1;
      this.angle += steering * steeringSensitivity * handbrakeSteering
        * dt * Math.sign(this.speed || 1);

      const forwardX = Math.cos(this.angle);
      const forwardY = Math.sin(this.angle);
      const lateralX = -forwardY;
      const lateralY = forwardX;
      let lateralSpeed = this.velocityX * lateralX + this.velocityY * lateralY;
      lateralSpeed += steering * speedRatio * (handbrake ? 82 : 12) * dt;
      lateralSpeed *= Math.exp(-(handbrake ? 3.2 : 12 * roadGrip) * dt);

      this.velocityX = forwardX * this.speed + lateralX * lateralSpeed;
      this.velocityY = forwardY * this.speed + lateralY * lateralSpeed;
      const nextX = this.x + this.velocityX * dt;
      const nextY = this.y + this.velocityY * dt;
      const hitboxMargin = Math.min(this.collisionHitbox.width, this.collisionHitbox.height) / 2;
      const constrained = track.constrainPoint(
        nextX,
        nextY,
        Math.min(PLAYER_ROAD_MARGIN, hitboxMargin)
      );
      const hitBoundary = constrained.x !== nextX || constrained.y !== nextY;
      this.x = constrained.x;
      this.y = constrained.y;

      if (hitBoundary) {
        const boundary = track.nearestPoint(this.x, this.y);
        let roadAngle = Math.atan2(
          boundary.next.y - boundary.previous.y,
          boundary.next.x - boundary.previous.x
        );
        if (this.speed < 0) roadAngle += Math.PI;
        if (Math.cos(roadAngle - this.angle) < 0) roadAngle += Math.PI;
        const angleDifference = Math.atan2(
          Math.sin(roadAngle - this.angle),
          Math.cos(roadAngle - this.angle)
        );
        this.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, angleDifference));
        this.speed *= Math.exp(-1.25 * dt);
        this.velocityX = Math.cos(this.angle) * this.speed;
        this.velocityY = Math.sin(this.angle) * this.speed;
      }

      this.steerVisual = approach(this.steerVisual, steering, 11, dt);
      this.turnLean = approach(this.turnLean, steering * speedRatio, 7, dt);
      this.engineGlow = approach(this.engineGlow, accelerate && !brake ? speedRatio : 0, 8, dt);
      this.brakeGlow = approach(this.brakeGlow, brake && Math.abs(this.speed) > 5 ? 1 : 0, 14, dt);

      const tireSlip = Math.abs(lateralSpeed);
      const tireSmoke = tireSlip > 24
        || (handbrake && steering !== 0 && Math.abs(this.speed) > 75)
        || (brake && Math.abs(this.speed) > 130);
      this.updateTireEffects(dt, tireSmoke);
    }

    updateTireEffects(dt, emitting) {
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const particle = this.particles[i];
        particle.life -= dt;
        if (particle.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        particle.x += particle.velocityX * dt;
        particle.y += particle.velocityY * dt;
        particle.size += 7 * dt;
      }

      if (!emitting) {
        this.particleTimer = 0;
        return;
      }

      this.particleTimer += dt;
      while (this.particleTimer >= 0.035 && this.particles.length < MAX_TIRE_PARTICLES) {
        this.particleTimer -= 0.035;
        const side = Math.random() < 0.5 ? -1 : 1;
        const rearX = this.x - Math.cos(this.angle) * 14;
        const rearY = this.y - Math.sin(this.angle) * 14;
        this.particles.push({
          x: rearX - Math.sin(this.angle) * side * 7,
          y: rearY + Math.cos(this.angle) * side * 7,
          velocityX: -this.velocityX * 0.08 + (Math.random() - 0.5) * 18,
          velocityY: -this.velocityY * 0.08 + (Math.random() - 0.5) * 18,
          life: 0.32 + Math.random() * 0.2,
          maxLife: 0.52,
          size: 2 + Math.random() * 2
        });
      }
    }

    triggerCollisionAnimation() {
      this.collisionAnimationTime = 0.42;
      this.collisionAnimationOrigin = { x: this.x, y: this.y };
      for (
        let index = 0;
        index < 18 && this.collisionParticles.length < MAX_COLLISION_PARTICLES;
        index += 1
      ) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 55 + Math.random() * 105;
        const life = 0.24 + Math.random() * 0.22;
        this.collisionParticles.push({
          x: this.x,
          y: this.y,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: 2 + Math.random() * 2,
          color: index % 3 === 0 ? "#fff3a1" : "#ff765f"
        });
      }
    }

    updateCollisionEffects(dt) {
      this.collisionAnimationTime = Math.max(0, this.collisionAnimationTime - dt);
      for (let index = this.collisionParticles.length - 1; index >= 0; index -= 1) {
        const particle = this.collisionParticles[index];
        particle.life -= dt;
        if (particle.life <= 0) {
          this.collisionParticles.splice(index, 1);
          continue;
        }
        particle.x += particle.velocityX * dt;
        particle.y += particle.velocityY * dt;
        particle.velocityX *= Math.exp(-2.2 * dt);
        particle.velocityY *= Math.exp(-2.2 * dt);
      }
    }

    render(ctx) {
      ctx.save();
      for (const particle of this.particles) {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.28;
        ctx.fillStyle = "#d9e0d7";
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const particle of this.collisionParticles) {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle + this.turnLean * 0.025);
      ctx.scale(1 + this.engineGlow * 0.025, 1 - this.engineGlow * 0.012);

      const glow = ctx.createRadialGradient(-22, 0, 1, -22, 0, 13);
      glow.addColorStop(0, `rgba(211, 251, 100, ${this.engineGlow * 0.55})`);
      glow.addColorStop(1, "rgba(211, 251, 100, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(-22, 0, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.fillRect(-21, -9, 42, 22);
      ctx.fillStyle = "#12191a";
      ctx.fillRect(-15, -11, 8, 4);
      ctx.fillRect(-15, 7, 8, 4);
      ctx.save();
      ctx.translate(13, -9);
      ctx.rotate(this.steerVisual * 0.42);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
      ctx.save();
      ctx.translate(13, 9);
      ctx.rotate(this.steerVisual * 0.42);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();

      if (this.invulnerable && Math.floor(this.invulnerabilityTime * 18) % 2 === 0) {
        ctx.globalAlpha = 0.42;
      }
      if (this.sprite) {
        ctx.drawImage(this.sprite, -24, -12, 48, 24);
      } else {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.roundRect(-20, -9, 40, 18, 5);
        ctx.fill();
        ctx.fillStyle = "rgba(10, 23, 28, 0.82)";
        ctx.beginPath();
        ctx.roundRect(-5, -7, 13, 14, 3);
        ctx.fill();
        ctx.fillStyle = "#f3f5e9";
        ctx.fillRect(15, -6, 3, 3);
        ctx.fillRect(15, 3, 3, 3);
        ctx.fillStyle = "#ff675f";
        ctx.fillRect(-19, -6, 3, 3);
        ctx.fillRect(-19, 3, 3, 3);
      }

      if (this.brakeGlow > 0.01) {
        ctx.save();
        ctx.globalAlpha = this.brakeGlow;
        ctx.fillStyle = "#ff473f";
        ctx.shadowColor = "#ff473f";
        ctx.shadowBlur = 5 + this.brakeGlow * 10;
        ctx.fillRect(-22, -6, 4, 4);
        ctx.fillRect(-22, 2, 4, 4);
        ctx.restore();
      }
      ctx.restore();

      if (this.collisionAnimationTime > 0) {
        const progress = 1 - this.collisionAnimationTime / 0.42;
        ctx.save();
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = "#ffb36b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          this.collisionAnimationOrigin.x,
          this.collisionAnimationOrigin.y,
          13 + progress * 24,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  Object.assign(__bundleExports, { Car });
};

__bundleFactories["src/game/CheckpointManager.js"] = function (__bundleExports) {
  const { crossedProgress } = __bundleRequire("src/game/trackProgress.js");
  class CheckpointManager {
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

  Object.assign(__bundleExports, { CheckpointManager });
};

__bundleFactories["src/game/collision.js"] = function (__bundleExports) {
  function normalizeHitbox(hitbox, defaults) {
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

  function getAabb(entity, hitbox = entity.collisionHitbox) {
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

  function aabbIntersects(first, second) {
    return first.left < second.right
      && first.right > second.left
      && first.top < second.bottom
      && first.bottom > second.top;
  }

  function getTrackWallContact(entity, hitbox, track) {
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

  Object.assign(__bundleExports, { normalizeHitbox, getAabb, aabbIntersects, getTrackWallContact });
};

__bundleFactories["src/game/DamageManager.js"] = function (__bundleExports) {
  class DamageManager {
    constructor({
      maxHealth = 100,
      damagePerHit = 25,
      invulnerabilityDuration = 1.5
    } = {}) {
      if (!Number.isFinite(maxHealth) || !(maxHealth > 0)
        || !Number.isFinite(damagePerHit) || !(damagePerHit > 0)
        || !Number.isFinite(invulnerabilityDuration) || !(invulnerabilityDuration >= 0)) {
        throw new RangeError("Damage settings must be positive values.");
      }

      this.maxHealth = maxHealth;
      this.health = maxHealth;
      this.damagePerHit = damagePerHit;
      this.invulnerabilityDuration = invulnerabilityDuration;
      this.invulnerabilityRemaining = 0;
      this.collisionCount = 0;
    }

    get invulnerable() {
      return this.invulnerabilityRemaining > 0;
    }

    update(dt) {
      const remaining = this.invulnerabilityRemaining - dt;
      this.invulnerabilityRemaining = remaining <= 1e-9 ? 0 : remaining;
    }

    registerCollision(hitCount = 1) {
      if (!Number.isInteger(hitCount) || hitCount < 1) {
        throw new RangeError("Collision hit count must be a positive integer.");
      }

      this.collisionCount += hitCount;
      const damaged = !this.invulnerable && this.health > 0;
      if (damaged) {
        this.health = Math.max(0, this.health - this.damagePerHit);
        this.invulnerabilityRemaining = this.invulnerabilityDuration;
      }

      return {
        damaged,
        gameOver: this.health === 0,
        health: this.health,
        collisionCount: this.collisionCount
      };
    }
  }

  Object.assign(__bundleExports, { DamageManager });
};

__bundleFactories["src/game/FreezeEffects.js"] = function (__bundleExports) {
  const MAX_ICE_PARTICLES = 96;

  class FreezeEffects {
    constructor() {
      this.particles = [];
      this.elapsed = 0;
      this.emissionTimer = 0;
      this.activationRemaining = 0;
      this.expirationRemaining = 0;
      this.pickupRemaining = 0;
      this.activationOrigin = null;
      this.expirationOrigin = null;
      this.pickupOrigin = null;
    }

    triggerActivation(x, y) {
      this.activationRemaining = 0.72;
      this.activationOrigin = { x, y };
      this.emitBurst(x, y, 24, 45, 115);
    }

    triggerExpiration(x, y) {
      this.expirationRemaining = 0.78;
      this.expirationOrigin = { x, y };
      this.emitBurst(x, y, 18, 35, 90);
    }

    triggerPickup(x, y) {
      this.pickupRemaining = 0.48;
      this.pickupOrigin = { x, y };
      this.emitBurst(x, y, 12, 25, 70);
    }

    emitBurst(x, y, count, minimumSpeed, speedRange) {
      for (let index = 0; index < count && this.particles.length < MAX_ICE_PARTICLES; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = minimumSpeed + Math.random() * speedRange;
        const life = 0.34 + Math.random() * 0.46;
        this.particles.push({
          x,
          y,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          life,
          maxLife: life,
          rotation: Math.random() * Math.PI,
          rotationSpeed: (Math.random() - 0.5) * 8,
          size: 2 + Math.random() * 3
        });
      }
    }

    update(dt, frozen, obstacles) {
      this.elapsed += dt;
      this.activationRemaining = Math.max(0, this.activationRemaining - dt);
      this.expirationRemaining = Math.max(0, this.expirationRemaining - dt);
      this.pickupRemaining = Math.max(0, this.pickupRemaining - dt);

      for (let index = this.particles.length - 1; index >= 0; index -= 1) {
        const particle = this.particles[index];
        particle.life -= dt;
        if (particle.life <= 0) {
          this.particles.splice(index, 1);
          continue;
        }
        particle.x += particle.velocityX * dt;
        particle.y += particle.velocityY * dt;
        particle.rotation += particle.rotationSpeed * dt;
        particle.velocityX *= Math.exp(-1.6 * dt);
        particle.velocityY *= Math.exp(-1.6 * dt);
      }

      if (!frozen) {
        this.emissionTimer = 0;
        return;
      }

      this.emissionTimer += dt;
      while (this.emissionTimer >= 0.09) {
        this.emissionTimer -= 0.09;
        const activeObstacles = obstacles.filter((obstacle) => obstacle.active);
        if (activeObstacles.length === 0) continue;
        const obstacle = activeObstacles[Math.floor(Math.random() * activeObstacles.length)];
        this.particles.push({
          x: obstacle.x + (Math.random() - 0.5) * obstacle.width,
          y: obstacle.y + (Math.random() - 0.5) * obstacle.height,
          velocityX: (Math.random() - 0.5) * 20,
          velocityY: -10 - Math.random() * 22,
          life: 0.48 + Math.random() * 0.24,
          maxLife: 0.72,
          rotation: Math.random() * Math.PI,
          rotationSpeed: (Math.random() - 0.5) * 5,
          size: 2 + Math.random() * 2
        });
        if (this.particles.length > MAX_ICE_PARTICLES) this.particles.shift();
      }
    }

    render(ctx) {
      ctx.save();
      for (const particle of this.particles) {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.9;
        ctx.fillStyle = "#b9f4ff";
        ctx.shadowColor = "#62dfff";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -particle.size);
        ctx.lineTo(particle.size * 0.65, 0);
        ctx.lineTo(0, particle.size);
        ctx.lineTo(-particle.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  Object.assign(__bundleExports, { FreezeEffects });
};

__bundleFactories["src/game/FreezePowerUpManager.js"] = function (__bundleExports) {
  const { aabbIntersects, getAabb } = __bundleRequire("src/game/collision.js");
  class FreezePowerUpManager {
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

  Object.assign(__bundleExports, { FreezePowerUpManager });
};

__bundleFactories["src/game/levels.js"] = function (__bundleExports) {
  const LEVELS = [
    {
      name: "Beginner Training Road",
      location: "TRAINING GROUNDS",
      surface: "#31543d",
      infield: "#416b48",
      accent: "#d3fb64",
      sky: "#182b27",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      practice: true,
      timeLimit: null,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 5,
        cooldown: 3,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      tutorial: true,
      trainingObjectives: [
        { id: "drive", instruction: "MOVE THE KART: DRIVE TO THE FIRST CHECKPOINT", points: 150 },
        { id: "observe", instruction: "OBSERVE THE SLOW HAZARD MOVING", points: 250 },
        { id: "freeze", instruction: "PRESS SPACE TO FREEZE THE OBSTACLES", points: 200 },
        { id: "avoid", instruction: "AVOID COLLISIONS TO THE SAFE CHECKPOINT", points: 200 },
        { id: "finish", instruction: "REACH THE CHECKERED FINISH LINE", points: 200 }
      ],
      checkpoints: [
        { id: "observation", progress: 0.18, label: "OBSERVE" },
        { id: "freeze-gate", progress: 0.43, label: "FREEZE" },
        { id: "safe-return", progress: 0.82, label: "SAFE" }
      ],
      obstacles: {
        difficulty: "easy",
        maxActive: 2,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "slidingObstacle",
            progress: 0.18,
            pattern: "alternatingSlide",
            speed: 8,
            movementBounds: { min: -22, max: 22 },
            movementInterval: 5.5,
            warningDuration: 0.45
          },
          {
            type: "slidingObstacle",
            progress: 0.68,
            pattern: "alternatingSlide",
            speed: 8,
            movementBounds: { min: -22, max: 22 },
            movementInterval: 5.5,
            phaseOffset: 2.75,
            warningDuration: 0.45
          }
        ],
        dynamicTypes: []
      },
      freezePowerUps: []
    },
    {
      name: "Moving Blocker Challenge",
      location: "BLOCKER TEST CIRCUIT",
      surface: "#463631",
      infield: "#70503f",
      accent: "#ffc078",
      sky: "#302522",
      turnOutset: 210,
      trackWidth: 144,
      grip: 0.96,
      rivalPace: 0.85,
      timeLimit: 120,
      laps: 1,
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 6,
        startingCharges: 3
      },
      obstacles: {
        difficulty: "medium",
        maxActive: 3,
        speedMultiplier: 0.86,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.11,
            pattern: "verticalSweep",
            speed: 24,
            movementBounds: { min: -18, max: 18 },
            movementInterval: 3.2,
            warningDuration: 1.2,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.49,
            pattern: "horizontalSweep",
            speed: 24,
            movementBounds: { min: -18, max: 18 },
            movementInterval: 3.2,
            warningDuration: 1.2,
            movementIndicator: true
          },
          {
            type: "roadBlocker",
            progress: 0.82,
            pattern: "alternatingSlide",
            direction: -1,
            speed: 25,
            movementBounds: { min: -20, max: 20 },
            movementInterval: 1.8,
            warningDuration: 1.2,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "cross-axis",
          label: "CROSS-AXIS GATE",
          instruction: "READ THE MOVING GATE AND FIND THE OPEN LANE",
          startProgress: 0.05,
          checkpointId: "split-one",
          points: 350
        },
        {
          id: "synchronized",
          label: "MOVING GATE",
          instruction: "TIME THE SWEEP AND USE TIME FREEZE IF NEEDED",
          startProgress: 0.4,
          checkpointId: "split-two",
          points: 400
        },
        {
          id: "alternating",
          label: "ALTERNATING SLALOM",
          instruction: "FOLLOW THE CHANGING SAFE PASSAGE",
          startProgress: 0.72,
          checkpointId: "split-three",
          points: 450
        }
      ],
      checkpoints: [
        { id: "split-one", progress: 0.38, label: "SEQUENCE 1" },
        { id: "split-two", progress: 0.7, label: "SEQUENCE 2" },
        { id: "split-three", progress: 0.94, label: "SEQUENCE 3" }
      ],
      freezePowerUps: [
        { progress: 0.05, laneOffset: 14 },
        { progress: 0.55, laneOffset: -14 }
      ]
    },
    {
      name: "Advanced Freeze Challenge",
      location: "CRYO CIRCUIT",
      surface: "#263b49",
      infield: "#3b6874",
      accent: "#83e3f3",
      sky: "#10232e",
      turnOutset: 210,
      trackWidth: 136,
      grip: 0.94,
      rivalPace: 0.9,
      timeLimit: 100,
      laps: 1,
      starThresholds: {
        three: 2450,
        two: 2050
      },
      healthDisplay: "points",
      damage: {
        maxHealth: 2,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 3,
        cooldown: 8,
        startingCharges: 2
      },
      obstacles: {
        difficulty: "hard",
        maxActive: 4,
        speedMultiplier: 1,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.1,
            pattern: "horizontalSweep",
            speed: 40,
            movementBounds: { min: -20, max: 20 },
            movementInterval: 2.8,
            warningDuration: 1.2,
            movementIndicator: true
          },
          {
            type: "rotatingBarrier",
            progress: 0.41,
            pattern: "rotatingSweep",
            movementInterval: 1.8,
            rotationSpeed: 1.9,
            warningDuration: 1.1,
            movementIndicator: true
          },
          {
            type: "slidingBarrier",
            progress: 0.58,
            pattern: "pathSweep",
            speed: 32,
            movementInterval: 3,
            warningDuration: 1.1,
            movementIndicator: true
          },
          {
            type: "roadBlocker",
            progress: 0.85,
            pattern: "alternatingSlide",
            movementAxis: "lateral",
            speed: 32,
            direction: 1,
            movementBounds: { min: -22, max: 22 },
            movementInterval: 1.7,
            warningDuration: 1.2,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      warningLights: [0.1, 0.41, 0.58, 0.85],
      challengeSequences: [
        {
          id: "cross-axis",
          label: "CROSS-AXIS GATE",
          instruction: "FREEZE THE OPENING MOVING GATE",
          startProgress: 0.05,
          checkpointId: "cryo-one",
          requiresFreeze: true,
          points: 300,
          multiplier: 1
        },
        {
          id: "orbit-slide",
          label: "ROTATE + SLIDE",
          instruction: "READ BOTH HAZARDS · SAVE CHARGE FOR THE FINAL GATE",
          startProgress: 0.38,
          checkpointId: "cryo-two",
          requiresFreeze: false,
          points: 350,
          multiplier: 1.5
        },
        {
          id: "phase-lock",
          label: "PHASE-LOCK GATE",
          instruction: "FREEZE THE FINAL MOVING GATE",
          startProgress: 0.78,
          checkpointId: "cryo-three",
          requiresFreeze: true,
          points: 400,
          multiplier: 2
        }
      ],
      checkpoints: [
        { id: "cryo-one", progress: 0.35, label: "CRYO 1" },
        { id: "cryo-two", progress: 0.75, label: "CRYO 2" },
        { id: "cryo-three", progress: 0.96, label: "CRYO 3" }
      ],
      freezePowerUps: [
        { progress: 0.04, laneOffset: -12 },
        { progress: 0.58, laneOffset: 12 }
      ]
    },
    {
      name: "Ultimate Time Freeze Challenge",
      location: "NEON GRID",
      surface: "#182747",
      infield: "#101b35",
      accent: "#79f5ff",
      sky: "#090f26",
      turnOutset: 210,
      trackWidth: 132,
      grip: 0.98,
      rivalPace: 0.93,
      laps: 4,
      timeLimit: 90,
      finalChallenge: true,
      starThresholds: {
        three: 3400,
        two: 2800
      },
      healthDisplay: "points",
      damage: {
        maxHealth: 2,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 2,
        cooldown: 10,
        maxCharges: 3,
        startingCharges: 3,
        unlimitedCharges: false
      },
      obstacles: {
        difficulty: "expert",
        maxActive: 5,
        speedMultiplier: 1.15,
        layout: [
          {
            type: "roadBlocker",
            progress: 0.08,
            pattern: "horizontalSweep",
            speed: 42,
            movementBounds: { min: -26, max: 26 },
            movementInterval: 1.9,
            warningDuration: 1.1,
            movementIndicator: true
          },
          {
            type: "rotatingBarrier",
            progress: 0.27,
            pattern: "rotatingSweep",
            rotationSpeed: 2,
            movementInterval: 1.7,
            warningDuration: 1,
            movementIndicator: true
          },
          {
            type: "slidingObstacle",
            progress: 0.36,
            pattern: "pathSweep",
            speed: 38,
            movementInterval: 1.8,
            warningDuration: 1,
            movementIndicator: true
          },
          {
            type: "roadBlocker",
            progress: 0.56,
            pattern: "alternatingSlide",
            movementAxis: "lateral",
            speed: 42,
            movementBounds: { min: -26, max: 26 },
            movementInterval: 1.1,
            warningDuration: 0.95,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.88,
            width: 72,
            height: 20,
            collisionHitbox: { width: 66, height: 16 },
            warningDuration: 0,
            movementIndicator: true,
            bossBarrier: true,
            movementPhases: [
              {
                label: "LATERAL SWEEP",
                duration: 3,
                warningDuration: 0.7,
                movementMode: "oscillate",
                movementAxis: "lateral",
                movementBounds: { min: -28, max: 28 },
                movementInterval: 1.8,
                speed: 52
              },
              {
                label: "LONGITUDINAL CROSS",
                duration: 3,
                warningDuration: 0.7,
                movementMode: "oscillate",
                movementAxis: "longitudinal",
                movementBounds: { min: -26, max: 26 },
                movementInterval: 1.8,
                speed: 50,
                direction: -1
              },
              {
                label: "ROTATION BURST",
                duration: 3,
                warningDuration: 0.8,
                movementMode: "rotate",
                movementAxis: "none",
                movementInterval: 0.85,
                rotationSpeed: 2.8,
                direction: 1,
                angleOffset: 0
              }
            ]
          }
        ],
        dynamicTypes: ["rotatingBarrier", "slidingObstacle", "trafficBarrier"],
        dynamicPatterns: ["alternatingSlide", "horizontalSweep", "pathSweep"]
      },
      warningLights: [0.08, 0.27, 0.36, 0.56, 0.88],
      challengeSequences: [
        {
          id: "cross-axis-entry",
          label: "MOVING GATE ENTRY",
          instruction: "THREAD THE OPENING MOVING GATE",
          startProgress: 0.04,
          checkpointId: "grid-sector-one",
          lap: 1,
          requiresFreeze: false,
          points: 400,
          multiplier: 1
        },
        {
          id: "rotating-lanes",
          label: "ROTATING LANES",
          instruction: "READ THE ROTATING AND SLIDING OPENINGS",
          startProgress: 0.22,
          checkpointId: "grid-sector-two",
          lap: 2,
          requiresFreeze: false,
          points: 500,
          multiplier: 1.25
        },
        {
          id: "sync-switches",
          label: "RAPID REVERSAL",
          instruction: "FOLLOW THE RAPIDLY REVERSING GATE",
          startProgress: 0.45,
          checkpointId: "grid-sector-three",
          lap: 3,
          requiresFreeze: false,
          points: 600,
          multiplier: 1.5
        },
        {
          id: "final-barrier",
          label: "FINAL BARRIER",
          instruction: "SAVE A FREEZE CHARGE FOR THE BOSS CROSSING",
          startProgress: 0.82,
          checkpointId: "grid-boss-clear",
          lap: 4,
          requiresFreeze: true,
          points: 800,
          multiplier: 2
        }
      ],
      checkpoints: [
        { id: "grid-sector-one", progress: 0.2, lap: 1, label: "SECTOR 1" },
        { id: "grid-sector-two", progress: 0.43, lap: 2, label: "SECTOR 2" },
        { id: "grid-sector-three", progress: 0.68, lap: 3, label: "SECTOR 3" },
        { id: "grid-boss-clear", progress: 0.96, lap: 4, label: "BOSS CLEAR" }
      ],
      freezePowerUps: [
        { progress: 0.03, laneOffset: 16 },
        { progress: 0.62, laneOffset: -16 }
      ]
    },
    {
      name: "Easy Traffic Road",
      location: "SLOW LANE DISTRICT",
      surface: "#3f5147",
      infield: "#5b765d",
      accent: "#d3fb64",
      sky: "#1b302b",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      practice: true,
      timeLimit: null,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 5,
        cooldown: 3,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 3,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.16,
            pattern: "horizontalSweep",
            speed: 8,
            movementBounds: { min: -30, max: 30 },
            movementInterval: 6.5,
            warningDuration: 0.45,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.5,
            pattern: "horizontalSweep",
            speed: 8,
            movementBounds: { min: -30, max: 30 },
            movementInterval: 6.5,
            phaseOffset: 3.25,
            warningDuration: 0.45,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.84,
            pattern: "horizontalSweep",
            speed: 8,
            movementBounds: { min: -30, max: 30 },
            movementInterval: 6.5,
            warningDuration: 0.45,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      checkpoints: [
        { id: "traffic-checkpoint", progress: 0.5, label: "CHECKPOINT" }
      ],
      freezePowerUps: []
    },
    {
      name: "Simple Moving Barriers",
      location: "GENTLE CROSSING",
      surface: "#40564b",
      infield: "#607a61",
      accent: "#d3fb64",
      sky: "#1c312c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 150,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 5,
        cooldown: 5,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 4,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.12,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -32, max: 32 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.35,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -32, max: 32 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.61,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -32, max: 32 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.84,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -32, max: 32 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "simple-barrier-road",
          label: "MOVING BARRIER ROAD",
          instruction: "WATCH THE BARRIERS · USE SPACE TO FREEZE",
          startProgress: 0,
          checkpointId: "simple-moving-checkpoint",
          requiresFreeze: false,
          points: 450,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "simple-moving-checkpoint", progress: 0.5, label: "CHECKPOINT" }
      ],
      barrierInstructions: [
        { progress: 0.08, message: "HORIZONTAL BARRIER · WATCH THE ARROWS" },
        { progress: 0.31, message: "VERTICAL BARRIER · FIND THE WIDE GAP" },
        { progress: 0.57, message: "HORIZONTAL BARRIER · SPACE FREEZES FOR 5S" },
        { progress: 0.80, message: "VERTICAL BARRIER · HOLD YOUR LINE" }
      ],
      freezePowerUps: []
    },
    {
      name: "Freeze and Drive Challenge",
      location: "CROSSING PRACTICE",
      surface: "#40574c",
      infield: "#627a60",
      accent: "#9deeff",
      sky: "#1c302e",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 160,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 5,
        cooldown: 5,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 4,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.12,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.36,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.63,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.85,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "first-freeze-crossing",
          label: "FIRST FREEZE CROSSING",
          instruction: "PRESS SPACE BEFORE THE FIRST CROSSING · FREEZE FOR 5S",
          startProgress: 0,
          checkpointId: "freeze-crossing-one",
          requiresFreeze: true,
          points: 450,
          multiplier: 1
        },
        {
          id: "final-freeze-crossing",
          label: "FINAL FREEZE CROSSING",
          instruction: "PRESS SPACE BEFORE THE FINAL CROSSING · THEN DRIVE THROUGH",
          startProgress: 0.45,
          checkpointId: "freeze-crossing-two",
          requiresFreeze: true,
          points: 550,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "freeze-crossing-one", progress: 0.45, label: "FREEZE 1" },
        { id: "freeze-crossing-two", progress: 0.92, label: "FREEZE 2" }
      ],
      starThresholds: {
        three: 1800,
        two: 1400
      },
      freezePowerUps: []
    },
    {
      name: "Road Crossing Adventure",
      location: "CROSSING PARKWAY",
      surface: "#40564c",
      infield: "#607a61",
      accent: "#d3fb64",
      sky: "#1c302c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 180,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 6,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 5,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.09,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.27,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.46,
            pattern: "crossingSweep",
            speed: 10,
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.67,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.84,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "road-crossing-one",
          label: "ROAD CROSSING 1",
          instruction: "DRIVE NORMALLY · FOLLOW THE SAFE ZONES",
          startProgress: 0,
          checkpointId: "road-crossing-checkpoint-one",
          requiresFreeze: false,
          points: 500,
          multiplier: 1
        },
        {
          id: "road-crossing-two",
          label: "ROAD CROSSING 2",
          instruction: "PRESS SPACE TO FREEZE THE FINAL CROSSING",
          startProgress: 0.45,
          checkpointId: "road-crossing-checkpoint-two",
          requiresFreeze: true,
          points: 600,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "road-crossing-checkpoint-one", progress: 0.45, label: "CROSSING 1" },
        { id: "road-crossing-checkpoint-two", progress: 0.92, label: "CROSSING 2" }
      ],
      safeZones: [0.18, 0.38, 0.58, 0.76],
      warningLights: [0.09, 0.27, 0.46, 0.67, 0.84],
      starThresholds: {
        three: 1900,
        two: 1500
      },
      freezePowerUps: []
    },
    {
      name: "Moving Gate Adventure",
      location: "GATEWAY PARKWAY",
      surface: "#40564c",
      infield: "#607a61",
      accent: "#9deeff",
      sky: "#1c302c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 180,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 6,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 6,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.08,
            pattern: "horizontalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.24,
            pattern: "verticalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.40,
            pattern: "horizontalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.57,
            pattern: "verticalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "trafficBarrier",
            progress: 0.74,
            pattern: "horizontalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true
          },
          {
            type: "slidingBarrier",
            progress: 0.86,
            pattern: "alternatingSlide",
            speed: 18,
            movementBounds: { min: -38, max: 38 },
            movementInterval: 4,
            directionWarningDuration: 0.8,
            warningDuration: 0.5,
            movementIndicator: true
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "moving-gate-one",
          label: "MOVING GATE ROAD",
          instruction: "DRIVE THROUGH WIDE OPENINGS · AVOID COLLISIONS",
          startProgress: 0,
          checkpointId: "moving-gate-checkpoint-one",
          requiresFreeze: false,
          points: 500,
          multiplier: 1
        },
        {
          id: "sliding-gate",
          label: "SLIDING GATE",
          instruction: "PRESS SPACE BEFORE THE SLIDING GATE · FREEZE FOR 4S",
          startProgress: 0.45,
          checkpointId: "moving-gate-checkpoint-two",
          requiresFreeze: true,
          points: 650,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "moving-gate-checkpoint-one", progress: 0.45, label: "GATE 1" },
        { id: "moving-gate-checkpoint-two", progress: 0.92, label: "GATE 2" }
      ],
      starThresholds: {
        three: 2000,
        two: 1600
      },
      freezePowerUps: []
    },
    {
      name: "Colorful Traffic Challenge",
      location: "COLORWAY PARKWAY",
      surface: "#40564c",
      infield: "#607a61",
      accent: "#d3fb64",
      sky: "#1c302c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 190,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 6,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 6,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.08,
            pattern: "horizontalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ffbd72"
          },
          {
            type: "trafficBarrier",
            progress: 0.18,
            pattern: "verticalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#9deeff"
          },
          {
            type: "slidingBarrier",
            progress: 0.38,
            pattern: "alternatingSlide",
            speed: 16,
            movementBounds: { min: -36, max: 36 },
            movementInterval: 4,
            directionWarningDuration: 0.8,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#e7a4ff"
          },
          {
            type: "trafficBarrier",
            progress: 0.48,
            pattern: "horizontalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ff715e"
          },
          {
            type: "trafficBarrier",
            progress: 0.68,
            pattern: "verticalSweep",
            speed: 12,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#79f5ff"
          },
          {
            type: "slidingBarrier",
            progress: 0.78,
            pattern: "alternatingSlide",
            speed: 16,
            movementBounds: { min: -36, max: 36 },
            movementInterval: 4,
            directionWarningDuration: 0.8,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#d3fb64"
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "color-section-one",
          label: "COLOR SECTION 1",
          instruction: "DRIVE THROUGH THE FIRST WIDE OPENING",
          startProgress: 0,
          checkpointId: "color-checkpoint-one",
          requiresFreeze: false,
          points: 500,
          multiplier: 1
        },
        {
          id: "color-section-two",
          label: "COLOR SECTION 2",
          instruction: "WATCH THE MOVING BARRIERS · KEEP YOUR LINE",
          startProgress: 0.29,
          checkpointId: "color-checkpoint-two",
          requiresFreeze: false,
          points: 550,
          multiplier: 1
        },
        {
          id: "color-section-three",
          label: "COLOR SECTION 3",
          instruction: "PRESS SPACE FOR THE FINAL SLIDING BARRIER",
          startProgress: 0.58,
          checkpointId: "color-checkpoint-three",
          requiresFreeze: true,
          points: 650,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "color-checkpoint-one", progress: 0.29, label: "SECTION 1" },
        { id: "color-checkpoint-two", progress: 0.58, label: "SECTION 2" },
        { id: "color-checkpoint-three", progress: 0.88, label: "SECTION 3" }
      ],
      sectionMarkers: [
        { progress: 0.14, color: "#ffbd72" },
        { progress: 0.43, color: "#9deeff" },
        { progress: 0.73, color: "#e7a4ff" }
      ],
      safeZones: [0.14, 0.43, 0.73],
      warningLights: [0.08, 0.18, 0.38, 0.48, 0.68, 0.78],
      starThresholds: {
        three: 2200,
        two: 1750
      },
      freezePowerUps: []
    },
    {
      name: "Smart Freeze Adventure",
      location: "FREEZE OBSERVATION PARKWAY",
      surface: "#40564c",
      infield: "#607a61",
      accent: "#d3fb64",
      sky: "#1c302c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 180,
      laps: 1,
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 8,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 6,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.10,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ffbd72"
          },
          {
            type: "trafficBarrier",
            progress: 0.22,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#9deeff"
          },
          {
            type: "rotatingBarrier",
            progress: 0.38,
            pattern: "rotatingSweep",
            rotationSpeed: 0.9,
            movementInterval: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#e7a4ff"
          },
          {
            type: "trafficBarrier",
            progress: 0.52,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ff715e"
          },
          {
            type: "trafficBarrier",
            progress: 0.68,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#79f5ff"
          },
          {
            type: "rotatingBarrier",
            progress: 0.84,
            pattern: "rotatingSweep",
            rotationSpeed: 0.9,
            movementInterval: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#d3fb64"
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "observe-first-gates",
          label: "OBSERVE THE GATES",
          instruction: "WATCH THE MOVEMENT · FIND THE WIDE PASSAGE",
          startProgress: 0,
          checkpointId: "smart-freeze-checkpoint-one",
          requiresFreeze: false,
          points: 500,
          multiplier: 1
        },
        {
          id: "smart-freeze-final",
          label: "SMART FREEZE",
          instruction: "OBSERVE THE ROTATING GATE · PRESS SPACE WHEN READY",
          startProgress: 0.45,
          checkpointId: "smart-freeze-checkpoint-two",
          requiresFreeze: true,
          points: 650,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "smart-freeze-checkpoint-one", progress: 0.45, label: "OBSERVE" },
        { id: "smart-freeze-checkpoint-two", progress: 0.92, label: "FREEZE" }
      ],
      sectionMarkers: [
        { progress: 0.16, color: "#ffbd72" },
        { progress: 0.45, color: "#9deeff" },
        { progress: 0.76, color: "#e7a4ff" }
      ],
      safeZones: [0.16, 0.45, 0.76],
      warningLights: [0.10, 0.22, 0.38, 0.52, 0.68, 0.84],
      starThresholds: {
        three: 1850,
        two: 1450
      },
      freezePowerUps: []
    },
    {
      name: "Final Road Adventure",
      location: "FINAL ROAD",
      surface: "#40564c",
      infield: "#607a61",
      accent: "#d3fb64",
      sky: "#1c302c",
      turnOutset: 210,
      trackWidth: 176,
      grip: 1,
      timeLimit: 210,
      laps: 1,
      finalChallenge: true,
      completionTitle: "LEVEL 12 COMPLETE",
      startPosition: { x: 300, y: 435, angle: 0 },
      finishZone: { progress: 0, label: "START / FINISH" },
      healthDisplay: "points",
      damage: {
        maxHealth: 3,
        damagePerHit: 1
      },
      damageOnWallContact: true,
      timeFreeze: {
        duration: 4,
        cooldown: 8,
        startingCharges: 3,
        unlimitedCharges: true,
        cooldownAfterDuration: true
      },
      obstacles: {
        difficulty: "easy",
        maxActive: 7,
        speedMultiplier: 0.75,
        layout: [
          {
            type: "trafficBarrier",
            progress: 0.08,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ffbd72"
          },
          {
            type: "trafficBarrier",
            progress: 0.18,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#9deeff"
          },
          {
            type: "slidingBarrier",
            progress: 0.31,
            pattern: "alternatingSlide",
            speed: 16,
            movementBounds: { min: -36, max: 36 },
            movementInterval: 4,
            directionWarningDuration: 0.8,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#e7a4ff"
          },
          {
            type: "rotatingBarrier",
            progress: 0.44,
            pattern: "rotatingSweep",
            rotationSpeed: 0.9,
            movementInterval: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ff715e"
          },
          {
            type: "trafficBarrier",
            progress: 0.57,
            pattern: "horizontalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#79f5ff"
          },
          {
            type: "trafficBarrier",
            progress: 0.72,
            pattern: "verticalSweep",
            speed: 10,
            movementBounds: { min: -34, max: 34 },
            movementInterval: 7,
            phaseOffset: 3.5,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#d3fb64"
          },
          {
            type: "slidingBarrier",
            progress: 0.84,
            pattern: "alternatingSlide",
            speed: 16,
            movementBounds: { min: -36, max: 36 },
            movementInterval: 4,
            directionWarningDuration: 0.8,
            warningDuration: 0.5,
            movementIndicator: true,
            accentColor: "#ffc078"
          }
        ],
        dynamicTypes: []
      },
      challengeSequences: [
        {
          id: "final-road-one",
          label: "FINAL ROAD 1",
          instruction: "FOLLOW THE WIDE OPENING · DRIVE NORMAL",
          startProgress: 0,
          checkpointId: "final-road-checkpoint-one",
          requiresFreeze: false,
          points: 550,
          multiplier: 1
        },
        {
          id: "final-road-two",
          label: "FINAL ROAD 2",
          instruction: "WATCH THE ROTATING BARRIER · KEEP YOUR LINE",
          startProgress: 0.29,
          checkpointId: "final-road-checkpoint-two",
          requiresFreeze: false,
          points: 600,
          multiplier: 1
        },
        {
          id: "final-road-three",
          label: "FINAL ROAD 3",
          instruction: "OBSERVE THE LAST GATE · PRESS SPACE WHEN READY",
          startProgress: 0.58,
          checkpointId: "final-road-checkpoint-three",
          requiresFreeze: true,
          points: 700,
          multiplier: 1
        }
      ],
      checkpoints: [
        { id: "final-road-checkpoint-one", progress: 0.29, label: "SECTION 1" },
        { id: "final-road-checkpoint-two", progress: 0.58, label: "SECTION 2" },
        { id: "final-road-checkpoint-three", progress: 0.88, label: "SECTION 3" }
      ],
      sectionMarkers: [
        { progress: 0.14, color: "#ffbd72" },
        { progress: 0.43, color: "#9deeff" },
        { progress: 0.73, color: "#e7a4ff" }
      ],
      safeZones: [0.14, 0.43, 0.73],
      warningLights: [0.08, 0.18, 0.31, 0.44, 0.57, 0.72, 0.84],
      starThresholds: {
        three: 2600,
        two: 2100
      },
      freezePowerUps: []
    }
  ];

  Object.assign(__bundleExports, { LEVELS });
};

__bundleFactories["src/game/Obstacle.js"] = function (__bundleExports) {
  const { normalizeHitbox } = __bundleRequire("src/game/collision.js");
  class Obstacle {
    constructor({
      id,
      type,
      position,
      origin = position,
      width,
      height,
      speed = 0,
      direction = 1,
      sprite = null,
      angle = 0,
      rotationSpeed = 0,
      movementAxis = { x: 0, y: 0 },
      movementBounds = null,
      movementMode = "bounce",
      movementInterval = 0,
      movementPath = null,
      phaseOffset = 0,
      syncGroup = null,
      warningDuration = 0,
      directionWarningDuration = 0,
      movementIndicator = false,
      rotationDirection = direction,
      offset = 0,
      collisionHitbox = null,
      accentColor = null,
      movementPhases = null,
      bossBarrier = false
    }) {
      if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        throw new TypeError("Obstacle position must contain finite x and y coordinates.");
      }
      if (!(width > 0) || !(height > 0)) {
        throw new RangeError("Obstacle width and height must be positive.");
      }
      if (movementBounds
        && (!Number.isFinite(movementBounds.min)
          || !Number.isFinite(movementBounds.max)
          || movementBounds.min >= movementBounds.max)) {
        throw new RangeError("Obstacle movement bounds must have finite min and max values.");
      }
      if (movementPhases !== null && (!Array.isArray(movementPhases) || movementPhases.length === 0)) {
        throw new TypeError("Obstacle movement phases must be a non-empty array.");
      }

      this.id = id;
      this.type = type;
      this.position = { x: position.x, y: position.y };
      this.origin = { x: origin.x, y: origin.y };
      this.width = width;
      this.height = height;
      this.collisionHitbox = normalizeHitbox(collisionHitbox, { width, height });
      this.accentColor = accentColor;
      this.speed = Math.max(0, speed);
      this.direction = direction < 0 ? -1 : 1;
      this.initialDirection = this.direction;
      this.sprite = sprite;
      this.angle = angle;
      this.baseAngle = angle;
      this.rotationSpeed = rotationSpeed;
      this.rotationDirection = rotationDirection < 0 ? -1 : 1;
      this.movementAxis = { x: movementAxis.x, y: movementAxis.y };
      this.movementBounds = movementBounds ? {
        min: movementBounds.min,
        max: movementBounds.max
      } : null;
      this.movementMode = movementMode;
      this.movementInterval = movementInterval;
      this.movementPath = movementPath
        ? [...movementPath].sort((a, b) => a.t - b.t)
        : null;
      this.phaseOffset = phaseOffset;
      this.syncGroup = syncGroup;
      this.warningDuration = warningDuration;
      this.directionWarningDuration = directionWarningDuration;
      this.movementIndicator = movementIndicator;
      this.warningRemaining = warningDuration;
      this.directionWarningRemaining = 0;
      this.elapsed = 0;
      this.offset = offset;
      this.active = true;
      this.bossBarrier = bossBarrier;
      this.movementPhases = movementPhases
        ? movementPhases.map((phase) => {
          if (!phase || !Number.isFinite(phase.duration) || phase.duration <= 0
            || !Number.isFinite(phase.warningDuration ?? 0)
            || (phase.warningDuration ?? 0) < 0
            || (phase.warningDuration ?? 0) >= phase.duration
            || !phase.movementAxis
            || !Number.isFinite(phase.movementAxis.x)
            || !Number.isFinite(phase.movementAxis.y)) {
            throw new TypeError("Each obstacle movement phase needs a duration, warning, and movement axis.");
          }
          return { ...phase };
        })
        : null;
      this.phaseCycleDuration = this.movementPhases
        ? this.movementPhases.reduce((total, phase) => total + phase.duration, 0)
        : 0;
      this.phaseIndex = -1;
      this.phaseLabel = "";
      this.pathTimeScale = this.getPathTimeScale();
      if (this.movementPath && this.movementInterval > 0) this.updatePath(0);
      if (this.movementMode === "oscillate" && this.movementBounds && this.speed > 0) {
        this.updateOscillation(0);
      }
    }

    get x() {
      return this.position.x;
    }

    get y() {
      return this.position.y;
    }

    update(dt, synchronizedTime = null) {
      if (!this.active) return;
      if (this.movementPhases) {
        this.updatePhasedMovement(dt, synchronizedTime);
        return;
      }

      if (this.warningRemaining > 0) {
        this.warningRemaining = Math.max(0, this.warningRemaining - dt);
        if (this.warningRemaining > 0) return;
      }

      const time = synchronizedTime === null ? this.elapsed + dt : synchronizedTime;
      this.elapsed = time;

      if (this.movementPath && this.movementInterval > 0) {
        this.updatePath(time);
      } else if (this.movementBounds && this.speed > 0 && this.movementMode === "oscillate") {
        this.updateOscillation(time);
      } else if (this.movementBounds && this.speed > 0) {
        this.updateLinearMotion(dt, time);
      }

      if (this.movementMode === "rotate" && this.movementInterval > 0) {
        const intervalIndex = Math.floor((time + this.phaseOffset) / this.movementInterval);
        this.rotationDirection = intervalIndex % 2 === 0
          ? this.initialDirection
          : -this.initialDirection;
      }
      this.angle = (this.angle + this.rotationSpeed * this.rotationDirection * dt) % (Math.PI * 2);
    }

    updatePhasedMovement(dt, synchronizedTime) {
      const time = synchronizedTime === null ? this.elapsed + dt : synchronizedTime;
      this.elapsed = time;
      const phaseTime = (((time + this.phaseOffset) % this.phaseCycleDuration)
        + this.phaseCycleDuration) % this.phaseCycleDuration;
      let phaseStart = 0;
      let phaseIndex = 0;
      while (phaseIndex < this.movementPhases.length - 1
        && phaseTime >= phaseStart + this.movementPhases[phaseIndex].duration) {
        phaseStart += this.movementPhases[phaseIndex].duration;
        phaseIndex += 1;
      }

      const phase = this.movementPhases[phaseIndex];
      const phaseElapsed = phaseTime - phaseStart;
      if (phaseIndex !== this.phaseIndex) {
        this.phaseIndex = phaseIndex;
        this.applyMovementPhase(phase);
      }

      this.warningRemaining = Math.max(0, phase.warningDuration - phaseElapsed);
      if (this.warningRemaining > 0) return;

      const movementElapsed = phaseElapsed - phase.warningDuration;
      if (this.movementMode === "oscillate" && this.movementBounds && this.speed > 0) {
        this.updateOscillation(movementElapsed);
      } else if (this.movementBounds && this.speed > 0) {
        this.updateLinearMotion(dt, movementElapsed);
      }
      if (this.movementMode === "rotate" && this.movementInterval > 0) {
        const intervalIndex = Math.floor(
          (movementElapsed + this.phaseOffset) / this.movementInterval
        );
        this.rotationDirection = intervalIndex % 2 === 0
          ? this.initialDirection
          : -this.initialDirection;
      }
      this.angle = (this.angle + this.rotationSpeed * this.rotationDirection * dt) % (Math.PI * 2);
    }

    applyMovementPhase(phase) {
      this.movementMode = phase.movementMode;
      this.movementAxis = { x: phase.movementAxis.x, y: phase.movementAxis.y };
      this.movementBounds = phase.movementBounds ? { ...phase.movementBounds } : null;
      this.movementPath = phase.movementPath
        ? [...phase.movementPath].sort((a, b) => a.t - b.t)
        : null;
      this.speed = Math.max(0, phase.speed ?? this.speed);
      this.direction = phase.direction < 0 ? -1 : 1;
      this.initialDirection = this.direction;
      this.rotationSpeed = phase.rotationSpeed ?? 0;
      this.rotationDirection = phase.rotationDirection < 0 ? -1 : this.direction;
      this.movementInterval = phase.movementInterval ?? 0;
      this.warningDuration = phase.warningDuration ?? 0;
      this.phaseLabel = phase.label || "";
      this.offset = 0;
      this.angle = this.baseAngle + (phase.angleOffset ?? 0);
      this.pathTimeScale = this.getPathTimeScale();
    }

    updateLinearMotion(dt, time) {
      if (this.movementMode === "alternate" && this.movementInterval > 0) {
        const intervalIndex = Math.floor((time + this.phaseOffset) / this.movementInterval);
        this.direction = this.initialDirection * (intervalIndex % 2 === 0 ? 1 : -1);
        const intervalProgress = ((time + this.phaseOffset) % this.movementInterval)
          / this.movementInterval;
        const timeToDirectionChange = (1 - intervalProgress) * this.movementInterval;
        this.directionWarningRemaining = timeToDirectionChange <= this.directionWarningDuration
          ? timeToDirectionChange
          : 0;
      }

      const { min, max } = this.movementBounds;
      this.offset += this.speed * this.direction * dt;
      while (this.offset > max || this.offset < min) {
        if (this.offset > max) {
          this.offset = max - (this.offset - max);
          this.direction = -1;
        } else {
          this.offset = min + (min - this.offset);
          this.direction = 1;
        }
      }
      this.position.x = this.origin.x + this.movementAxis.x * this.offset;
      this.position.y = this.origin.y + this.movementAxis.y * this.offset;
    }

    updateOscillation(time) {
      const { min, max } = this.movementBounds;
      const interval = this.movementInterval || (Math.PI * (max - min)) / this.speed;
      const amplitude = (max - min) / 2;
      const requestedRate = (Math.PI * 2) / interval;
      const speedLimitedRate = this.speed / Math.max(amplitude, 0.001);
      const cycleRate = Math.min(requestedRate, speedLimitedRate);
      const phase = (time + this.phaseOffset) * cycleRate;
      const cycle = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this.offset = min + (max - min) * (0.5 - Math.cos(cycle) * 0.5);
      this.direction = Math.sin(cycle) >= 0 ? this.initialDirection : -this.initialDirection;
      this.position.x = this.origin.x + this.movementAxis.x * this.offset;
      this.position.y = this.origin.y + this.movementAxis.y * this.offset;
    }

    getPathTimeScale() {
      if (!this.movementPath || !this.movementInterval || this.speed <= 0) return 1;
      let fastestSegment = 0;
      for (let index = 0; index < this.movementPath.length - 1; index += 1) {
        const start = this.movementPath[index];
        const end = this.movementPath[index + 1];
        const segmentTime = (end.t - start.t) * this.movementInterval;
        if (segmentTime <= 0) continue;
        const segmentDistance = Math.hypot(end.x - start.x, end.y - start.y);
        fastestSegment = Math.max(fastestSegment, segmentDistance / segmentTime);
      }
      return fastestSegment > 0 ? Math.min(1, this.speed / fastestSegment) : 1;
    }

    updatePath(time) {
      const phase = (((time * this.pathTimeScale + this.phaseOffset) % this.movementInterval)
        + this.movementInterval) % this.movementInterval / this.movementInterval;
      const path = this.movementPath;
      let start = path[0];
      let end = path[path.length - 1];

      for (let index = 0; index < path.length - 1; index += 1) {
        if (phase >= path[index].t && phase <= path[index + 1].t) {
          start = path[index];
          end = path[index + 1];
          break;
        }
      }

      const span = end.t - start.t;
      const amount = span > 0 ? (phase - start.t) / span : 0;
      this.position.x = this.origin.x + start.x + (end.x - start.x) * amount;
      this.position.y = this.origin.y + start.y + (end.y - start.y) * amount;
    }

    deactivate() {
      this.active = false;
    }

    render(ctx, frozen = false) {
      if (!this.active) return;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);
      if (frozen) {
        ctx.shadowColor = "#62dfff";
        ctx.shadowBlur = 15;
      }
      if (this.warningRemaining > 0) {
        const warningElapsed = this.warningDuration - this.warningRemaining;
        ctx.globalAlpha = 0.55 + Math.sin(warningElapsed * 20) * 0.25;
        ctx.strokeStyle = "#ff675f";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 0, this.width / 2 + 7, this.height / 2 + 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      if (this.directionWarningRemaining > 0) {
        ctx.strokeStyle = "#ffbd72";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(0, 0, this.width / 2 + 10, this.height / 2 + 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (this.sprite) {
        ctx.drawImage(this.sprite, -this.width / 2, -this.height / 2, this.width, this.height);
      } else {
        ctx.fillStyle = this.type === "slidingObstacle" ? "#ffbd72" : "#df584f";
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        ctx.strokeStyle = "#f2f0e5";
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
      }
      if (this.accentColor) {
        ctx.strokeStyle = this.accentColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
      }
      if (this.movementIndicator && this.speed > 0 && !frozen) {
        const directionAngle = Math.atan2(
          this.movementAxis.y * this.direction,
          this.movementAxis.x * this.direction
        ) - this.angle;
        ctx.save();
        ctx.rotate(directionAngle);
        ctx.translate(0, -this.height / 2 - 8);
        ctx.strokeStyle = "#ffdc75";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.lineTo(2, -4);
        ctx.moveTo(6, 0);
        ctx.lineTo(2, 4);
        ctx.stroke();
        ctx.restore();
      }
      if (frozen) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(142, 237, 255, 0.9)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
      }
      ctx.restore();
    }
  }

  Object.assign(__bundleExports, { Obstacle });
};

__bundleFactories["src/game/obstacleConfigs.js"] = function (__bundleExports) {
  const OBSTACLE_TYPES = {
    roadBlocker: {
      sprite: "obstacleRoadBlocker",
      width: 62,
      height: 18,
      collisionHitbox: { width: 56, height: 14 },
      angleOffset: Math.PI / 2,
      warningDuration: 0.65
    },
    trafficBarrier: {
      sprite: "obstacleTrafficBarrier",
      width: 58,
      height: 16,
      collisionHitbox: { width: 52, height: 12 },
      angleOffset: Math.PI / 2,
      warningDuration: 0.65
    },
    slidingObstacle: {
      sprite: "obstacleSliding",
      width: 24,
      height: 24,
      collisionHitbox: { width: 20, height: 20 },
      speed: 26,
      movementBounds: { min: -22, max: 22 },
      movementAxis: "lateral",
      warningDuration: 0.9
    },
    slidingBarrier: {
      sprite: "obstacleTrafficBarrier",
      width: 58,
      height: 16,
      collisionHitbox: { width: 52, height: 12 },
      angleOffset: Math.PI / 2,
      speed: 38,
      movementAxis: "lateral",
      warningDuration: 0.9
    },
    rotatingBarrier: {
      sprite: "obstacleRotating",
      width: 58,
      height: 12,
      collisionHitbox: { width: 54, height: 8 },
      angleOffset: Math.PI / 2,
      rotationSpeed: 1.25,
      warningDuration: 0.9
    }
  };

  const OBSTACLE_MOVEMENT_PATTERNS = {
    horizontalSweep: {
      movementAxis: "horizontal",
      movementMode: "oscillate",
      movementBounds: { min: -26, max: 26 },
      movementInterval: 3.2,
      speed: 34
    },
    verticalSweep: {
      movementAxis: "vertical",
      movementMode: "oscillate",
      movementBounds: { min: -26, max: 26 },
      movementInterval: 3.2,
      speed: 34
    },
    alternatingSlide: {
      movementAxis: "lateral",
      movementMode: "alternate",
      movementBounds: { min: -22, max: 22 },
      movementInterval: 1.5,
      speed: 28
    },
    pathSweep: {
      movementMode: "path",
      movementInterval: 4.2,
      movementPath: [
        { t: 0, x: -18, y: 0 },
        { t: 0.25, x: 0, y: -16 },
        { t: 0.5, x: 18, y: 0 },
        { t: 0.75, x: 0, y: 16 },
        { t: 1, x: -18, y: 0 }
      ]
    },
    crossingSweep: {
      movementMode: "path",
      movementInterval: 7,
      movementPath: [
        { t: 0, x: -34, y: 0 },
        { t: 0.25, x: 34, y: 0 },
        { t: 0.5, x: 34, y: 34 },
        { t: 0.75, x: -34, y: 34 },
        { t: 1, x: -34, y: 0 }
      ]
    },
    rotatingSweep: {
      movementMode: "rotate",
      movementInterval: 1.8,
      rotationSpeed: 2.1
    }
  };

  const OBSTACLE_DIFFICULTIES = {
    easy: {
      maxActive: 5,
      spawnInterval: 11,
      speedMultiplier: 0.75
    },
    medium: {
      maxActive: 6,
      spawnInterval: 8.5,
      speedMultiplier: 1
    },
    hard: {
      maxActive: 7,
      spawnInterval: 6.5,
      speedMultiplier: 1.2
    },
    expert: {
      maxActive: 8,
      spawnInterval: 5,
      speedMultiplier: 1.45
    }
  };

  Object.assign(__bundleExports, { OBSTACLE_TYPES, OBSTACLE_MOVEMENT_PATTERNS, OBSTACLE_DIFFICULTIES });
};

__bundleFactories["src/game/ObstacleManager.js"] = function (__bundleExports) {
  const { Obstacle } = __bundleRequire("src/game/Obstacle.js");
  const { OBSTACLE_DIFFICULTIES,
    OBSTACLE_MOVEMENT_PATTERNS,
    OBSTACLE_TYPES } = __bundleRequire("src/game/obstacleConfigs.js");
  const { aabbIntersects, getAabb, getTrackWallContact } = __bundleRequire("src/game/collision.js");
  function resolveMovementAxis(axis, tangent, normal) {
    if (axis === "horizontal") return { x: 1, y: 0 };
    if (axis === "vertical") return { x: 0, y: 1 };
    if (axis === "longitudinal") return tangent;
    if (axis === "lateral") return normal;
    if (axis && typeof axis === "object") return axis;
    if (axis !== undefined && axis !== null && axis !== "none") {
      throw new Error(`Unknown obstacle movement axis: ${axis}`);
    }
    return { x: 0, y: 0 };
  }

  class ObstacleManager {
    constructor(track, config, assets = null) {
      if (!config || typeof config !== "object") {
        throw new TypeError("Obstacle manager requires a level obstacle configuration.");
      }
      this.track = track;
      this.assets = assets;
      this.config = config;
      this.difficulty = OBSTACLE_DIFFICULTIES[config.difficulty];
      if (!this.difficulty) {
        throw new Error(`Unknown obstacle difficulty: ${config.difficulty}`);
      }
      this.maxActive = config.maxActive ?? this.difficulty.maxActive;
      this.spawnInterval = config.spawnInterval ?? this.difficulty.spawnInterval;
      this.speedMultiplier = config.speedMultiplier ?? this.difficulty.speedMultiplier;
      this.dynamicTypes = config.dynamicTypes || [];
      this.obstacles = [];
      this.elapsed = 0;
      this.spawnTimer = this.spawnInterval;
      this.spawnIndex = 0;
      this.nextId = 1;
      this.timeScale = 1;
      this.patternClocks = new Map();
      this.previousObstacleContacts = new Set();

      (config.layout || []).forEach((definition) => {
        if (this.activeCount < this.maxActive) this.spawn(definition);
      });
    }

    get activeCount() {
      return this.obstacles.reduce((count, obstacle) => count + Number(obstacle.active), 0);
    }

    spawn(definition, progress) {
      if (!definition || typeof definition !== "object") {
        throw new TypeError("Obstacle spawn requires a configuration object.");
      }
      const type = OBSTACLE_TYPES[definition.type];
      if (!type) throw new Error(`Unknown obstacle type: ${definition.type}`);
      if (definition.pattern && !OBSTACLE_MOVEMENT_PATTERNS[definition.pattern]) {
        throw new Error(`Unknown obstacle movement pattern: ${definition.pattern}`);
      }
      const spawnProgress = progress ?? definition.progress;
      if (!Number.isFinite(spawnProgress)) {
        throw new TypeError("Obstacle spawn requires a finite track progress value.");
      }

      const index = Math.floor((((spawnProgress % 1) + 1) % 1) * this.track.length);
      const point = this.track.points[index];
      const previous = this.track.points[(index + this.track.length - 1) % this.track.length];
      const next = this.track.points[(index + 1) % this.track.length];
      const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
      const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
      const pattern = OBSTACLE_MOVEMENT_PATTERNS[definition.pattern] || {};
      const settings = { ...pattern, ...definition };
      const movementAxis = resolveMovementAxis(
        settings.movementAxis ?? type.movementAxis,
        { x: Math.cos(angle), y: Math.sin(angle) },
        normal
      );
      const movementBounds = settings.movementBounds ?? type.movementBounds ?? null;
      const movementPath = settings.movementPath ?? type.movementPath ?? null;
      const movementPhases = settings.movementPhases?.map((phase) => ({
        ...phase,
        speed: phase.speed === undefined ? undefined : phase.speed * this.speedMultiplier,
        rotationSpeed: phase.rotationSpeed === undefined
          ? undefined
          : phase.rotationSpeed * this.speedMultiplier,
        movementAxis: resolveMovementAxis(
          phase.movementAxis,
          { x: Math.cos(angle), y: Math.sin(angle) },
          normal
        )
      })) ?? null;
      const laneOffset = settings.laneOffset ?? 0;
      const usesPath = Boolean(movementPath);
      const usesAxisMotion = Boolean(movementBounds)
        && (movementAxis.x !== 0 || movementAxis.y !== 0);
      const origin = usesPath
        ? { x: point.x + normal.x * laneOffset, y: point.y + normal.y * laneOffset }
        : usesAxisMotion
          ? { x: point.x, y: point.y }
          : { x: point.x + normal.x * laneOffset, y: point.y + normal.y * laneOffset };
      const offset = usesAxisMotion && !usesPath ? laneOffset : 0;
      const obstacle = new Obstacle({
        id: this.nextId,
        type: settings.type,
        position: {
          x: origin.x + (usesAxisMotion && !usesPath ? movementAxis.x * offset : 0),
          y: origin.y + (usesAxisMotion && !usesPath ? movementAxis.y * offset : 0)
        },
        origin,
        width: settings.width ?? type.width,
        height: settings.height ?? type.height,
        speed: (settings.speed ?? type.speed ?? 0) * this.speedMultiplier,
        direction: settings.direction ?? 1,
        sprite: this.assets?.image(type.sprite) || null,
        angle: angle + (settings.angleOffset ?? type.angleOffset ?? 0),
        rotationSpeed: (settings.rotationSpeed ?? type.rotationSpeed ?? 0) * this.speedMultiplier,
        movementAxis,
        movementBounds,
        movementMode: settings.movementMode ?? (usesPath ? "path" : "bounce"),
        movementInterval: settings.movementInterval ?? 0,
        movementPath,
        phaseOffset: settings.phaseOffset ?? 0,
        syncGroup: settings.syncGroup ?? null,
        warningDuration: settings.warningDuration ?? type.warningDuration ?? 0,
        directionWarningDuration: settings.directionWarningDuration ?? 0,
        movementIndicator: settings.movementIndicator ?? false,
        offset,
        rotationDirection: settings.rotationDirection ?? settings.direction ?? 1,
        collisionHitbox: settings.collisionHitbox ?? type.collisionHitbox,
        accentColor: settings.accentColor ?? null,
        movementPhases,
        bossBarrier: settings.bossBarrier ?? false
      });
      this.nextId += 1;
      this.obstacles.push(obstacle);
      return obstacle;
    }

    remove(obstacleOrId) {
      const obstacle = typeof obstacleOrId === "number"
        ? this.obstacles.find((item) => item.id === obstacleOrId)
        : obstacleOrId;
      obstacle?.deactivate();
    }

    clear() {
      this.obstacles.forEach((obstacle) => obstacle.deactivate());
      this.obstacles.length = 0;
    }

    setTimeScale(scale) {
      if (!Number.isFinite(scale)) {
        throw new TypeError("Obstacle time scale must be a finite number.");
      }
      this.timeScale = Math.max(0, Math.min(3, scale));
    }

    update(dt, playerProgress = 0) {
      const motionDelta = dt * this.timeScale;
      if (motionDelta === 0) return;

      this.elapsed += motionDelta;
      const groups = new Set(
        this.obstacles
          .filter((obstacle) => obstacle.active && obstacle.syncGroup)
          .map((obstacle) => obstacle.syncGroup)
      );
      groups.forEach((group) => {
        const members = this.obstacles.filter(
          (obstacle) => obstacle.active && obstacle.syncGroup === group
        );
        if (members.every((obstacle) => obstacle.warningRemaining <= 0)) {
          this.patternClocks.set(group, (this.patternClocks.get(group) || 0) + motionDelta);
        }
      });
      this.obstacles.forEach((obstacle) => {
        if (!obstacle.syncGroup) {
          obstacle.update(motionDelta);
          return;
        }
        obstacle.update(motionDelta, this.patternClocks.get(obstacle.syncGroup));
      });
      this.obstacles = this.obstacles.filter((obstacle) => obstacle.active);

      if (this.activeCount >= this.maxActive || this.dynamicTypes.length === 0) {
        this.spawnTimer = this.spawnInterval;
        return;
      }

      this.spawnTimer -= motionDelta;
      if (this.spawnTimer <= 0) {
        this.spawnDynamic(playerProgress);
        this.spawnTimer = this.spawnInterval;
      }
    }

    spawnDynamic(playerProgress) {
      const type = this.dynamicTypes[this.spawnIndex % this.dynamicTypes.length];
      const lead = 0.12 + (this.spawnIndex % 3) * 0.07;
      const laneOffsets = [-18, 18, 0];
      const patterns = this.config.dynamicPatterns || [];
      const definition = {
        type,
        laneOffset: laneOffsets[this.spawnIndex % laneOffsets.length],
        direction: this.spawnIndex % 2 === 0 ? 1 : -1,
        pattern: patterns.length > 0 ? patterns[this.spawnIndex % patterns.length] : undefined
      };
      this.spawnIndex += 1;
      return this.spawn(definition, playerProgress + lead);
    }

    resolvePlayerCollision(car, track = this.track) {
      const playerBounds = getAabb(car);
      const contacts = [];
      const currentObstacleContacts = new Set();

      for (const obstacle of this.obstacles) {
        if (!obstacle.active) continue;
        if (!aabbIntersects(playerBounds, getAabb(obstacle))) continue;
        currentObstacleContacts.add(obstacle.id);
        contacts.push(obstacle);
        if (!obstacle.bossBarrier) obstacle.deactivate();
      }

      const previousState = car.collisionState || { wall: false, obstacleIds: [] };
      const wallContact = getTrackWallContact(car, car.collisionHitbox, track);
      const wallEntered = Boolean(wallContact) && !previousState.wall;
      const newObstacleContacts = contacts.filter(
        (obstacle) => !this.previousObstacleContacts.has(obstacle.id)
      );
      car.collisionState = {
        wall: Boolean(wallContact),
        obstacleIds: [...currentObstacleContacts]
      };
      car.collisionEvents = [
        ...newObstacleContacts.map((obstacle) => ({ type: "obstacle", obstacleId: obstacle.id })),
        ...(wallEntered ? [{ type: "wall" }] : [])
      ];
      this.previousObstacleContacts = currentObstacleContacts;

      if (newObstacleContacts.length > 0 || wallEntered) {
        const impactScale = newObstacleContacts.length > 0 ? 0.28 : 0.5;
        car.speed *= impactScale;
        car.velocityX *= impactScale;
        car.velocityY *= impactScale;
        car.brakeGlow = 1;
      }

      if (wallContact) {
        const outwardSpeed = car.velocityX * wallContact.radialX
          + car.velocityY * wallContact.radialY;
        if (outwardSpeed > 0) {
          car.velocityX -= wallContact.radialX * outwardSpeed;
          car.velocityY -= wallContact.radialY * outwardSpeed;
        }
      }

      return car.collisionEvents;
    }

    render(renderer, frozen = false) {
      this.obstacles.forEach((obstacle) => renderer.drawObstacle(obstacle, frozen));
    }
  }

  Object.assign(__bundleExports, { ObstacleManager });
};

__bundleFactories["src/game/ProgressManager.js"] = function (__bundleExports) {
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

  class ProgressManager {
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

  Object.assign(__bundleExports, { ProgressManager });
};

__bundleFactories["src/game/RacingGame.js"] = function (__bundleExports) {
  const { GAME_STATES, StateManager } = __bundleRequire("src/core/StateManager.js");
  const { Car } = __bundleRequire("src/game/Car.js");
  const { DamageManager } = __bundleRequire("src/game/DamageManager.js");
  const { FreezeEffects } = __bundleRequire("src/game/FreezeEffects.js");
  const { FreezePowerUpManager } = __bundleRequire("src/game/FreezePowerUpManager.js");
  const { LEVELS } = __bundleRequire("src/game/levels.js");
  const { ObstacleManager } = __bundleRequire("src/game/ObstacleManager.js");
  const { TimeFreeze, TIME_FREEZE_CONFIG } = __bundleRequire("src/game/TimeFreeze.js");
  const { Track } = __bundleRequire("src/game/track.js");
  const { aabbIntersects, getAabb, getTrackWallContact } = __bundleRequire("src/game/collision.js");
  const { SoundEffects } = __bundleRequire("src/audio/SoundEffects.js");
  const { CheckpointManager } = __bundleRequire("src/game/CheckpointManager.js");
  const { ProgressManager } = __bundleRequire("src/game/ProgressManager.js");
  const { crossedProgress } = __bundleRequire("src/game/trackProgress.js");
  const PLAYER_COLOR = "#d3fb64";
  const RIVAL_COLORS = ["#ff715e", "#6fd5f3", "#e7a4ff"];
  const TRAINING_OBSERVATION_DISTANCE = 130;
  const TRAINING_OBSERVATION_DURATION = 0.75;
  const TRAINING_SCORE_PER_HEALTH = 100;
  const TRAINING_COLLISION_PENALTY = 100;

  class RacingGame {
    constructor(assets = null) {
      this.assets = assets;
      this.states = new StateManager();
      this.levelIndex = 0;
      this.menuIndex = 0;
      this.menuScreen = "home";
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
      this.barrierInstructionIndex = 0;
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
      this.barrierInstructionIndex = 0;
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
      if (input.wasPressed("KeyM")) this.toggleSound();
      if (this.states.currentName !== GAME_STATES.PAUSED) this.elapsed += dt;
      this.states.update(dt, input);
    }

    updateState(state, dt, input) {
      if (state === GAME_STATES.MENU) {
        if (this.isPointerPressed(input, 780, 28, 190, 42)) {
          this.toggleSound();
          return;
        }
        if (this.menuScreen === "home") {
          if (input.wasPressed("Enter", "Space")
            || this.isPointerPressed(input, 350, 482, 300, 56)) {
            this.menuScreen = "levels";
            this.menuNoticeRemaining = 0;
            return;
          }
          const quickStartKey = [
            "Digit1", "Digit2", "Digit3", "Digit4", "Digit5",
            "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"
          ]
            .find((code) => input.wasPressed(code));
          if (quickStartKey) {
            const digit = Number(quickStartKey.slice(-1));
            const levelIndex = digit === 0 ? 9 : digit - 1;
            this.menuIndex = levelIndex;
            this.startRace(levelIndex);
          }
          return;
        }
        if (input.wasPressed("Escape")
          || this.isPointerPressed(input, 35, 505, 210, 58)) {
          this.menuScreen = "home";
          this.menuNoticeRemaining = 0;
          return;
        }
        const cardWidth = 222;
        const cardHeight = 96;
        const cardGapX = 14;
        const cardGapY = 10;
        const columns = 4;
        const cardStartX = (1000 - (cardWidth * columns + cardGapX * (columns - 1))) / 2;
        const cardStartY = 170;
        for (let index = 0; index < LEVELS.length; index += 1) {
          const column = index % columns;
          const row = Math.floor(index / columns);
          const cardX = cardStartX + column * (cardWidth + cardGapX);
          const cardY = cardStartY + row * (cardHeight + cardGapY);
          if (!this.isPointerPressed(input, cardX, cardY, cardWidth, cardHeight)) continue;
          this.menuIndex = index;
          this.levelIndex = index;
          if (!this.progressManager.isLevelUnlocked(index)) {
            this.menuNotice = `COMPLETE LEVEL ${index} TO UNLOCK THIS TRACK`;
            this.menuNoticeRemaining = 2.5;
          } else {
            this.menuNoticeRemaining = 0;
          }
          return;
        }
        if (input.wasPressed("ArrowLeft", "KeyA")) {
          this.moveMenuSelection(-1);
        }
        if (input.wasPressed("ArrowRight", "KeyD")) {
          this.moveMenuSelection(1);
        }
        if (input.wasPressed("Enter", "Space")
          || this.isPointerPressed(input, 350, 505, 300, 58)) {
          this.startRace(this.menuIndex);
        }
        const quickStartCodes = [
          "Digit1", "Digit2", "Digit3", "Digit4", "Digit5",
          "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"
        ];
        const quickStartCode = quickStartCodes.find((code) => input.wasPressed(code));
        if (quickStartCode) {
          const digit = Number(quickStartCode.slice(-1));
          const levelIndex = digit === 0 ? 9 : digit - 1;
          this.startRace(levelIndex);
        }
        return;
      }

      if (state === GAME_STATES.LEVEL_INTRO) {
        if (input.wasPressed("Enter", "Space")
          || this.isPointerPressed(input, 350, 388, 300, 48)) {
          this.changeState(GAME_STATES.PLAYING);
        }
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
        this.updateBarrierInstructions(currentTrackProgress);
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
        if (input.wasPressed("Escape", "KeyP", "Enter", "Space")
          || this.isPointerPressed(input, 345, 207, 310, 48)) {
          this.changeState(GAME_STATES.PLAYING);
          return;
        }
        if (input.wasPressed("KeyR")
          || this.isPointerPressed(input, 345, 268, 310, 48)) {
          this.startRace(this.levelIndex);
          return;
        }
        if (this.isPointerPressed(input, 345, 329, 310, 48)) {
          this.toggleSound();
          return;
        }
        if (input.wasPressed("KeyQ")
          || this.isPointerPressed(input, 345, 390, 310, 48)) {
          this.menuScreen = "levels";
          this.changeState(GAME_STATES.MENU);
        }
        return;
      }

      if (state === GAME_STATES.LEVEL_COMPLETE) {
        const canContinue = this.level.tutorial
          ? this.trainingResult?.successful
          : this.level.challengeSequences
            ? this.challengeResult?.successful
            : true;
        if (input.wasPressed("KeyR")
          || this.isPointerPressed(input, 205, 405, 250, 58)) {
          this.startRace(this.levelIndex);
          return;
        }
        if (input.wasPressed("Enter", "Space")
          || this.isPointerPressed(input, 545, 405, 250, 58)) {
          if (canContinue && this.levelIndex < LEVELS.length - 1) {
            this.startRace(this.levelIndex + 1);
          } else if (canContinue) {
            this.menuScreen = "levels";
            this.changeState(GAME_STATES.MENU);
          }
          return;
        }
        if (input.wasPressed("Escape")
          || this.isPointerPressed(input, 400, 468, 200, 42)) {
          this.menuScreen = "levels";
          this.changeState(GAME_STATES.MENU);
        }
        return;
      }

      if (state === GAME_STATES.GAME_OVER) {
        if (input.wasPressed("Enter", "Space", "KeyR")
          || this.isPointerPressed(input, 250, 396, 220, 54)) {
          this.startRace(this.levelIndex);
          return;
        }
        if (input.wasPressed("Escape")
          || this.isPointerPressed(input, 500, 396, 220, 54)) {
          this.menuScreen = "levels";
          this.changeState(GAME_STATES.MENU);
          return;
        }
        if (this.isPointerPressed(input, 380, 464, 240, 46)) {
          this.menuScreen = "home";
          this.changeState(GAME_STATES.MENU);
        }
      }
    }

    isPointerPressed(input, x, y, width, height) {
      return input.pointerWasPressed?.(x, y, width, height) === true;
    }

    toggleSound() {
      return this.soundEffects.toggle();
    }

    getPlayerStats() {
      const records = LEVELS.map((_, index) => this.progressManager.getRecord(index));
      const completedLevels = records.filter(Boolean).length;
      const totalStars = records.reduce((total, record) => total + (record?.stars || 0), 0);
      const totalBestScore = records.reduce((total, record) => total + (record?.bestScore || 0), 0);
      return {
        completedLevels,
        totalStars,
        totalBestScore,
        availableLevels: Math.min(LEVELS.length, this.progressManager.data.highestUnlockedLevel + 1),
        achievements: [
          { title: "FIRST FINISH", unlocked: completedLevels >= 1 },
          { title: "STAR COLLECTOR", unlocked: totalStars >= 6 },
          { title: "CAMPAIGN CHAMPION", unlocked: completedLevels === LEVELS.length }
        ]
      };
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

    updateBarrierInstructions(progress) {
      const instructions = this.level.barrierInstructions;
      if (!Array.isArray(instructions)) return;
      const instruction = instructions[this.barrierInstructionIndex];
      if (!instruction || progress < instruction.progress) return;
      this.setTrainingNotice(instruction.message, instruction.color || "#9deeff");
      this.barrierInstructionIndex += 1;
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

    getCurrentScore() {
      if (this.trainingState) return this.getTrainingScore();
      if (this.challengeState) return this.getChallengeScoreBreakdown().score;
      if (!this.damageManager) return 0;
      const healthScore = this.damageManager.health / this.damageManager.maxHealth * 1000;
      return Math.max(
        0,
        Math.round(healthScore - this.damageManager.collisionCount * TRAINING_COLLISION_PENALTY)
      );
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
        achievementStatus: successful ? "TRAINING GRAD" : "NOT EARNED",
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
      if (state === GAME_STATES.PAUSED) this.renderPauseMenu(renderer);
      if (state === GAME_STATES.LEVEL_COMPLETE) {
        if (this.trainingResult) {
          renderer.drawTrainingResults(
            this.trainingResult,
            this.progressManager.getRecord(this.levelIndex),
            this.levelIndex
          );
        } else if (this.challengeResult) {
          renderer.drawChallengeResults(
            this.challengeResult,
            this.progressManager.getRecord(this.levelIndex),
            this.level,
            this.levelIndex,
            this.finalVictoryRemaining,
            LEVELS.length
          );
        } else {
          const place = this.positionText();
          this.renderOverlay(renderer, "RACE COMPLETE", `${place} PLACE  ·  ENTER / SPACE  ${this.levelIndex < LEVELS.length - 1 ? "NEXT TRACK" : "MAIN MENU"}  ·  R  REPLAY`);
        }
      }
      if (state === GAME_STATES.GAME_OVER) {
        this.renderGameOver(renderer);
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

      renderer.drawButton(780, 28, 190, 42, `SOUND  ${this.soundEffects.enabled ? "ON" : "OFF"}`, {
        accent: this.soundEffects.enabled ? level.accent : "#ffbd72"
      });
      if (this.menuScreen === "home") {
        this.renderHomeMenu(renderer);
        return;
      }
      this.renderLevelSelection(renderer);
    }

    renderHomeMenu(renderer) {
      const stats = this.getPlayerStats();
      renderer.drawText("ARCADE CAMPAIGN", 500, 69, {
        size: 10,
        color: "#c5d0c5",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      renderer.drawText("NEON", 500, 123, { size: 64, weight: 900, color: "#f0f3e8" });
      renderer.drawText("APEX", 500, 181, {
        size: 58,
        weight: 900,
        color: this.level.accent,
        shadow: this.level.accent,
        shadowBlur: 18
      });
      renderer.drawText("TWELVE TRACKS. ONE GRID. YOUR LEGACY.", 500, 216, {
        size: 11,
        color: "#c5d0c5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });

      renderer.drawPanel(175, 247, 650, 114, 0.9);
      const statColumns = [
        { x: 255, label: "LEVELS CLEARED", value: `${stats.completedLevels} / ${LEVELS.length}` },
        { x: 420, label: "TOTAL STARS", value: `${stats.totalStars} / ${LEVELS.length * 3}` },
        { x: 585, label: "BEST SCORE", value: stats.totalBestScore.toLocaleString("en-US") },
        { x: 750, label: "UNLOCKED", value: `${stats.availableLevels} / ${LEVELS.length}` }
      ];
      statColumns.forEach((stat) => {
        renderer.drawText(stat.label, stat.x, 276, {
          size: 7,
          color: "#9eaaa0",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        });
        renderer.drawText(stat.value, stat.x, 319, {
          size: 24,
          color: this.level.accent,
          weight: 700
        });
      });

      renderer.drawText("CAREER ACHIEVEMENTS", 500, 388, {
        size: 9,
        color: "#c5d0c5",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      stats.achievements.forEach((achievement, index) => {
        const x = 150 + index * 235;
        renderer.drawPanel(x, 405, 220, 54, achievement.unlocked ? 0.92 : 0.58);
        renderer.drawText(achievement.title, x + 110, 423, {
          size: 10,
          color: achievement.unlocked ? this.level.accent : "#77837a",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
        renderer.drawText(achievement.unlocked ? "UNLOCKED" : "LOCKED", x + 110, 443, {
          size: 7,
          color: achievement.unlocked ? "#dce5d2" : "#68736b",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        });
      });
      if (this.menuNoticeRemaining > 0) {
        renderer.drawText(this.menuNotice, 500, 469, {
          size: 8,
          color: "#ffbd72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
      }
      renderer.drawButton(350, 482, 300, 56, "START GAME", {
        accent: this.level.accent,
        selected: true
      });
      renderer.drawText("ENTER  ·  START GAME     M  ·  SOUND SETTINGS", 500, 566, {
        size: 8,
        color: "#a9b5aa",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }

    renderLevelSelection(renderer) {
      const { ctx } = renderer;
      const level = this.level;
      const stats = this.getPlayerStats();
      renderer.drawText("SELECT YOUR TRACK", 500, 103, {
        size: 32,
        color: "#f0f3e8"
      });
      renderer.drawText(
        `CAREER  ${stats.completedLevels}/${LEVELS.length} COMPLETE  ·  ${stats.totalStars}/${LEVELS.length * 3} STARS  ·  BEST ${stats.totalBestScore.toLocaleString("en-US")}`,
        500,
        143,
        {
          size: 8,
          color: "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );

      const cardWidth = 222;
      const cardHeight = 96;
      const cardGapX = 14;
      const cardGapY = 10;
      const columns = 4;
      const startX = (1000 - (cardWidth * columns + cardGapX * (columns - 1))) / 2;
      const startY = 170;
      LEVELS.forEach((item, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = startX + column * (cardWidth + cardGapX);
        const y = startY + row * (cardHeight + cardGapY);
        const selected = index === this.menuIndex;
        const unlocked = this.progressManager.isLevelUnlocked(index);
        const record = this.progressManager.getRecord(index);
        renderer.drawPanel(x, y, cardWidth, cardHeight, selected ? 0.95 : 0.76);
        ctx.save();
        ctx.strokeStyle = selected
          ? unlocked ? item.accent : "#ffbd72"
          : "rgba(255,255,255,0.1)";
        ctx.lineWidth = selected ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(x, y, cardWidth, cardHeight, 12);
        ctx.stroke();
        ctx.restore();
        renderer.drawText(`TRACK 0${index + 1}`, x + 14, y + 20, {
          size: 8,
          align: "left",
          color: unlocked ? item.accent : "#6f7a72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
        renderer.drawText(unlocked ? "UNLOCKED" : "LOCKED", x + cardWidth - 14, y + 20, {
          size: 7,
          align: "right",
          color: unlocked ? "#b8c2b9" : "#ffbd72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
        renderer.drawText(item.name, x + cardWidth / 2, y + 47, {
          size: item.name.length > 19 ? 12 : 14,
          color: unlocked && selected ? "#f0f3e8" : "#77837a"
        });
        renderer.drawText(`${item.laps} LAPS  ·  ${item.location}`, x + cardWidth / 2, y + 66, {
          size: 8,
          color: unlocked ? "#9eaaa0" : "#68736b",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        });
        renderer.drawText(
          !unlocked
            ? `CLEAR LEVEL ${index} TO UNLOCK`
            : record
              ? `BEST ${record.bestScore.toLocaleString("en-US")}  ·  ${record.stars} STARS`
              : "NEW TRACK  ·  NO RECORD",
          x + cardWidth / 2,
          y + 84,
          {
            size: !unlocked ? 6 : 7,
            color: unlocked ? item.accent : "#ffbd72",
            font: "'DM Mono', Consolas, monospace",
            weight: 500
          }
        );
      });
      if (this.menuNoticeRemaining > 0) {
        renderer.drawText(this.menuNotice, 500, 491, {
          size: 8,
          color: "#ffbd72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
      }
      const unlocked = this.progressManager.isLevelUnlocked(this.menuIndex);
      renderer.drawButton(
        350,
        505,
        300,
        58,
        unlocked
          ? `START LEVEL 0${this.menuIndex + 1}  ·  ${level.tutorial ? "TRAINING" : "RACE"}`
          : `LEVEL 0${this.menuIndex + 1}  ·  LOCKED`,
        {
          accent: unlocked ? level.accent : "#ffbd72",
          disabled: !unlocked,
          selected: unlocked
        }
      );
      renderer.drawButton(35, 505, 210, 58, "BACK TO MAIN MENU", {
        accent: "#dce5d2"
      });
      renderer.drawText("CLICK A TRACK OR USE  ←  →  ·  ENTER TO START  ·  ESC TO GO BACK", 500, 582, {
        size: 7,
        color: "#a9b5aa",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }

    renderPauseMenu(renderer) {
      const { ctx } = renderer;
      ctx.save();
      ctx.fillStyle = "rgba(10, 15, 16, 0.76)";
      ctx.fillRect(0, 0, 1000, 600);
      ctx.restore();
      renderer.drawPanel(240, 125, 520, 360, 0.97);
      renderer.drawText("RACE PAUSED", 500, 165, {
        size: 38,
        color: this.level.accent
      });
      renderer.drawText(`${this.level.name.toUpperCase()}  ·  LAP ${this.lap}/${this.level.laps}`, 500, 190, {
        size: 8,
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      renderer.drawButton(345, 207, 310, 48, "RESUME RACE", {
        accent: this.level.accent,
        selected: true
      });
      renderer.drawButton(345, 268, 310, 48, "RESTART LEVEL", {
        accent: "#f0f3e8"
      });
      renderer.drawButton(
        345,
        329,
        310,
        48,
        `SOUND SETTINGS  ·  ${this.soundEffects.enabled ? "ON" : "OFF"}`,
        { accent: this.soundEffects.enabled ? "#9deeff" : "#ffbd72" }
      );
      renderer.drawButton(345, 390, 310, 48, "LEVEL SELECT", {
        accent: "#dce5d2"
      });
      renderer.drawText("ESC / P  RESUME   ·   R  RESTART   ·   Q  LEVEL SELECT   ·   M  SOUND", 500, 466, {
        size: 7,
        color: "#a9b5aa",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }

    renderGameOver(renderer) {
      const { ctx } = renderer;
      ctx.save();
      ctx.fillStyle = "rgba(10, 15, 16, 0.8)";
      ctx.fillRect(0, 0, 1000, 600);
      ctx.restore();
      renderer.drawPanel(190, 100, 620, 420, 0.97);
      renderer.drawText(this.gameOverReason === "damage" ? "KART WRECKED" : "TIME EXPIRED", 500, 151, {
        size: 40,
        color: "#ffbd72"
      });
      renderer.drawText(`LEVEL 0${this.levelIndex + 1}  ·  LAP ${Math.min(this.lap, this.level.laps)} / ${this.level.laps}`, 500, 192, {
        size: 9,
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      renderer.drawText(`SCORE  ${this.getCurrentScore().toLocaleString("en-US")}`, 500, 240, {
        size: 22,
        color: this.level.accent
      });
      renderer.drawText(
        `HEALTH  ${Math.ceil(this.damageManager.health)}/${this.damageManager.maxHealth}  ·  HITS  ${this.damageManager.collisionCount}`,
        500,
        272,
        {
          size: 9,
          color: "#dce5d2",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );
      renderer.drawText(`RACE TIME  ${this.formatTime(this.raceElapsed)}`, 500, 298, {
        size: 9,
        color: "#a9b5aa",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      renderer.drawButton(250, 396, 220, 54, "RESTART LEVEL", {
        accent: this.level.accent,
        selected: true
      });
      renderer.drawButton(500, 396, 220, 54, "LEVEL SELECT", {
        accent: "#dce5d2"
      });
      renderer.drawButton(380, 464, 240, 46, "MAIN MENU", {
        accent: "#dce5d2"
      });
      renderer.drawText("ENTER / R  RESTART   ·   ESC  LEVEL SELECT   ·   M  SOUND", 500, 536, {
        size: 7,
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
      if (this.states.currentName === GAME_STATES.LEVEL_COMPLETE) {
        renderer.drawText(
          `SCORE  ${this.getCurrentScore().toLocaleString("en-US")}  ·  TIME  ${this.formatTime(this.raceElapsed)}`,
          500,
          374,
          {
            size: 9,
            color: "#dce5d2",
            font: "'DM Mono', Consolas, monospace",
            weight: 500
          }
        );
        renderer.drawButton(205, 405, 250, 58, "R  REPLAY LEVEL", {
          accent: "#dce5d2"
        });
        renderer.drawButton(
          545,
          405,
          250,
          58,
          this.levelIndex < LEVELS.length - 1
            ? `ENTER  CONTINUE TO LEVEL 0${this.levelIndex + 2}`
            : "ENTER  TRACK SELECT",
          {
            accent: this.level.accent,
            selected: true
          }
        );
        renderer.drawButton(400, 468, 200, 42, "LEVEL SELECTION", {
          accent: "#dce5d2"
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
      renderer.drawButton(350, 388, 300, 48, "START TRAINING", {
        accent: this.level.accent,
        selected: true
      });
    }

    formatTime(seconds) {
      const minutes = Math.floor(seconds / 60);
      const remainder = (seconds % 60).toFixed(2).padStart(5, "0");
      return `${String(minutes).padStart(2, "0")}:${remainder}`;
    }
  }

  Object.assign(__bundleExports, { RacingGame });
};

__bundleFactories["src/game/TimeFreeze.js"] = function (__bundleExports) {
  const TIME_FREEZE_CONFIG = Object.freeze({
    duration: 2.5,
    cooldown: 10,
    maxCharges: 3,
    startingCharges: 1,
    unlimitedCharges: false,
    cooldownAfterDuration: false
  });

  class TimeFreeze {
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

  Object.assign(__bundleExports, { TIME_FREEZE_CONFIG, TimeFreeze });
};

__bundleFactories["src/game/track.js"] = function (__bundleExports) {
  function createSegments(turnOutset) {
    return [
      { from: [270, 435], to: [730, 435], control1: [420, 435], control2: [580, 435] },
      { from: [730, 435], to: [730, 165], control1: [730 + turnOutset, 435], control2: [730 + turnOutset, 165] },
      { from: [730, 165], to: [270, 165], control1: [580, 165], control2: [420, 165] },
      { from: [270, 165], to: [270, 435], control1: [270 - turnOutset, 165], control2: [270 - turnOutset, 435] }
    ];
  }

  function cubicPoint(segment, t) {
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;
    return {
      x: uu * u * segment.from[0]
        + 3 * uu * t * segment.control1[0]
        + 3 * u * tt * segment.control2[0]
        + tt * t * segment.to[0],
      y: uu * u * segment.from[1]
        + 3 * uu * t * segment.control1[1]
        + 3 * u * tt * segment.control2[1]
        + tt * t * segment.to[1]
    };
  }

  class Track {
    constructor(level) {
      this.level = level;
      this.width = level.trackWidth ?? 108;
      this.segments = createSegments(level.turnOutset);
      this.points = [];
      const samplesPerSegment = 50;

      this.segments.forEach((segment) => {
        for (let i = 0; i < samplesPerSegment; i += 1) {
          this.points.push(cubicPoint(segment, i / samplesPerSegment));
        }
      });
      this.length = this.points.length;
    }

    nearestPoint(x, y) {
      let nearestIndex = 0;
      let nearestDistanceSquared = Infinity;

      for (let index = 0; index < this.points.length; index += 1) {
        const point = this.points[index];
        const dx = x - point.x;
        const dy = y - point.y;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < nearestDistanceSquared) {
          nearestDistanceSquared = distanceSquared;
          nearestIndex = index;
        }
      }

      return {
        index: nearestIndex,
        distance: Math.sqrt(nearestDistanceSquared),
        point: this.points[nearestIndex],
        next: this.points[(nearestIndex + 1) % this.length],
        previous: this.points[(nearestIndex + this.length - 1) % this.length]
      };
    }

    constrainPoint(x, y, edgeMargin = 0) {
      const nearest = this.nearestPoint(x, y);
      const maxDistance = Math.max(0, this.width / 2 - edgeMargin);
      if (nearest.distance <= maxDistance || nearest.distance === 0) {
        return { x, y };
      }

      const scale = maxDistance / nearest.distance;
      return {
        x: nearest.point.x + (x - nearest.point.x) * scale,
        y: nearest.point.y + (y - nearest.point.y) * scale
      };
    }
  }

  Object.assign(__bundleExports, { Track });
};

__bundleFactories["src/game/trackProgress.js"] = function (__bundleExports) {
  function normalizeProgress(progress) {
    return ((progress % 1) + 1) % 1;
  }

  function crossedProgress(previous, current, target) {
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

  Object.assign(__bundleExports, { crossedProgress });
};

__bundleFactories["src/main.js"] = function (__bundleExports) {
  const { AssetLoader } = __bundleRequire("src/core/AssetLoader.js");
  const { Engine } = __bundleRequire("src/core/Engine.js");
  const { RacingGame } = __bundleRequire("src/game/RacingGame.js");
  async function main() {
    const canvas = document.querySelector("#game-canvas");
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("The game canvas element #game-canvas was not found.");
    }

    const assets = await new AssetLoader().load({
      playerCar: "./assets/player-car.svg",
      obstacleRoadBlocker: "./assets/obstacle-road-blocker.svg",
      obstacleTrafficBarrier: "./assets/obstacle-traffic-barrier.svg",
      obstacleSliding: "./assets/obstacle-sliding.svg",
      obstacleRotating: "./assets/obstacle-rotating.svg"
    });
    const game = new RacingGame(assets);
    const engine = new Engine(canvas, game, assets);
    engine.start();
  }

  main().catch((error) => {
    console.error("Neon Apex failed to initialize:", error);
    const canvas = document.querySelector("#game-canvas");
    if (canvas instanceof HTMLCanvasElement) {
      const context = canvas.getContext("2d");
      context.fillStyle = "#101619";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#f0f3e8";
      context.font = "18px sans-serif";
      context.textAlign = "center";
      context.fillText("The game could not start. Check the browser console for details.", canvas.width / 2, canvas.height / 2);
    }
  });
};

__bundleFactories["src/rendering/Renderer.js"] = function (__bundleExports) {
  const { getAabb } = __bundleRequire("src/game/collision.js");
  class Renderer {
    constructor(canvas, assets) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.assets = assets;
      this.pixelRatio = 1;
      this.trackLayers = new WeakMap();
      this.trackPaths = new WeakMap();
    }

    setPixelRatio(ratio) {
      this.pixelRatio = ratio;
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    beginFrame() {
      this.ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
      this.ctx.clearRect(0, 0, 1000, 600);
    }

    drawTrack(track, time = 0) {
      let layer = this.trackLayers.get(track);
      if (!layer) {
        layer = document.createElement("canvas");
        layer.width = 1000;
        layer.height = 600;
        this.drawStaticTrack(layer.getContext("2d"), track);
        this.trackLayers.set(track, layer);
      }

      this.ctx.drawImage(layer, 0, 0);
      this.drawAnimatedMarkings(track, time);
      this.drawWarningLights(track, time);
    }

    getTrackPath(track) {
      let path = this.trackPaths.get(track);
      if (!path) {
        path = new Path2D();
        path.moveTo(...track.segments[0].from);
        track.segments.forEach((segment) => {
          path.bezierCurveTo(...segment.control1, ...segment.control2, ...segment.to);
        });
        this.trackPaths.set(track, path);
      }
      return path;
    }

    drawStaticTrack(ctx, track) {
      const level = track.level;
      const path = this.getTrackPath(track);
      ctx.fillStyle = level.sky;
      ctx.fillRect(0, 0, 1000, 600);

      ctx.save();
      ctx.fillStyle = level.infield;
      ctx.fillRect(0, 0, 1000, 600);
      ctx.globalAlpha = 0.14;
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 173 + 39) % 1000;
        const y = (i * 97 + 24) % 600;
        ctx.fillStyle = i % 2 ? "#dff9bd" : "#101916";
        ctx.beginPath();
        ctx.arc(x, y, 3 + (i % 4) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const drawLoop = (width, color, dash = []) => {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke(path);
        ctx.setLineDash([]);
      };

      drawLoop(track.width + 18, "#dce5d2");
      drawLoop(track.width + 6, level.accent);
      drawLoop(track.width, "#28343b");
      drawLoop(track.width - 14, level.surface);
      drawLoop(2.5, "rgba(255,255,255,0.46)", [4, 20]);

      for (let i = 0; i < 14; i += 1) {
        const y = 418 + i * 2.5;
        ctx.fillStyle = i % 2 ? "#f5f2e8" : "#df584f";
        ctx.fillRect(267 + i * 2.4, y, 3, 12);
        ctx.fillRect(730 - i * 2.4, y, 3, 12);
      }

      this.drawFinishZone(track, ctx);
      this.drawSafeZones(track, ctx);
      this.drawTrackDecor(track, ctx);
    }

    drawFinishZone(track, ctx) {
      const zone = track.level.finishZone || { progress: 0 };
      const index = Math.floor((((zone.progress % 1) + 1) % 1) * track.length);
      const point = track.points[index];
      const previous = track.points[(index + track.length - 1) % track.length];
      const next = track.points[(index + 1) % track.length];
      const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
      const tangent = { x: Math.cos(angle), y: Math.sin(angle) };
      const normal = { x: -tangent.y, y: tangent.x };
      const tileSize = 11;
      const tileCount = Math.ceil(track.width / tileSize);

      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(angle + Math.PI / 2);
      for (let row = 0; row < 2; row += 1) {
        for (let column = 0; column < tileCount; column += 1) {
          ctx.fillStyle = (row + column) % 2 === 0 ? "#f1f0e5" : "#19201f";
          ctx.fillRect(
            -6 + row * 6,
            -track.width / 2 + column * tileSize,
            6,
            Math.min(tileSize, track.width - column * tileSize)
          );
        }
      }

      if (zone.label) {
        ctx.restore();
        ctx.save();
        ctx.translate(
          point.x + tangent.x * 42 - normal.x * track.width * 0.22,
          point.y + tangent.y * 42 - normal.y * track.width * 0.22
        );
        ctx.rotate(angle);
        ctx.font = "700 9px 'DM Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f1f0e5";
        ctx.fillText(zone.label, 0, 0);
      }
      ctx.restore();
    }

    drawSafeZones(track, ctx) {
      const safeZones = track.level.safeZones;
      if (!Array.isArray(safeZones)) return;

      safeZones.forEach((progress) => {
        const index = Math.floor(progress * track.length);
        const point = track.points[index];
        const previous = track.points[(index + track.length - 1) % track.length];
        const next = track.points[(index + 1) % track.length];
        const angle = Math.atan2(next.y - previous.y, next.x - previous.x);

        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(angle);
        ctx.fillStyle = "rgba(211, 251, 100, 0.12)";
        ctx.strokeStyle = "rgba(211, 251, 100, 0.52)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.roundRect(-28, -track.width * 0.42, 56, track.width * 0.84, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#d3fb64";
        ctx.font = "700 8px 'DM Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("SAFE", 0, 0);
        ctx.restore();
      });
    }

    drawAnimatedMarkings(track, time) {
      const { ctx } = this;
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.32)";
      ctx.setLineDash([2, 26]);
      ctx.lineDashOffset = -(time * 26) % 28;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke(this.getTrackPath(track));
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }

    drawWarningLights(track, time) {
      const warningLights = track.level.warningLights;
      if (!Array.isArray(warningLights)) return;

      const { ctx } = this;
      warningLights.forEach((progress, index) => {
        const pointIndex = Math.floor(progress * track.length);
        const point = track.points[pointIndex];
        const previous = track.points[(pointIndex + track.length - 1) % track.length];
        const next = track.points[(pointIndex + 1) % track.length];
        const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
        const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
        const pulse = (Math.sin(time * 6 + index * 1.7) + 1) / 2;
        const lightOffset = track.width / 2 + 12;

        ctx.save();
        ctx.fillStyle = track.level.accent;
        ctx.shadowColor = track.level.accent;
        ctx.shadowBlur = 4 + pulse * 8;
        ctx.globalAlpha = 0.3 + pulse * 0.7;
        [-1, 1].forEach((side) => {
          ctx.beginPath();
          ctx.arc(
            point.x + normal.x * lightOffset * side,
            point.y + normal.y * lightOffset * side,
            2.5 + pulse,
            0,
            Math.PI * 2
          );
          ctx.fill();
        });
        ctx.restore();
      });
    }

    drawTrackDecor(track, ctx = this.ctx) {
      ctx.save();
      ctx.font = "700 10px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.fillText(track.level.location, 500, 300);
      ctx.font = "500 9px 'DM Mono', monospace";
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillText("NEON APEX   //   RACE CIRCUIT", 500, 318);
      const sectionMarkers = track.level.sectionMarkers;
      if (Array.isArray(sectionMarkers)) {
        sectionMarkers.forEach((marker, index) => {
          const pointIndex = Math.floor(marker.progress * track.length);
          const point = track.points[pointIndex];
          const previous = track.points[(pointIndex + track.length - 1) % track.length];
          const next = track.points[(pointIndex + 1) % track.length];
          const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
          const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
          ctx.save();
          ctx.translate(point.x, point.y);
          ctx.rotate(angle);
          ctx.fillStyle = marker.color;
          ctx.globalAlpha = 0.42;
          ctx.fillRect(-28, -track.width * 0.46, 56, track.width * 0.92);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = "#f0f3e8";
          ctx.font = "700 8px 'DM Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`SECTION ${index + 1}`, 0, 0);
          ctx.restore();
        });
      }
      ctx.restore();
    }

    drawCar(car) {
      car.render(this.ctx);
    }

    drawCheckpointMarkers(track, checkpointManager, currentLap = 1) {
      const { ctx } = this;
      const checkpoints = checkpointManager.checkpoints
        .filter((checkpoint) => checkpoint.lap === currentLap);
      checkpoints.forEach((checkpoint) => {
        const index = Math.floor(checkpoint.progress * track.length);
        const point = track.points[index];
        const previous = track.points[(index + track.length - 1) % track.length];
        const next = track.points[(index + 1) % track.length];
        const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
        const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
        const isNext = checkpoint === checkpointManager.nextCheckpointForLap(currentLap);
        const color = checkpoint.reached ? "#718676" : isNext ? "#9deeff" : "#6f8b79";

        ctx.save();
        for (const side of [-1, 1]) {
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = isNext ? 10 : 4;
          ctx.beginPath();
          ctx.arc(
            point.x + normal.x * track.width * 0.43 * side,
            point.y + normal.y * track.width * 0.43 * side,
            isNext ? 5 : 3.5,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();

        if (isNext) {
          const labelX = point.x - normal.x * (track.width * 0.62);
          const labelY = point.y - normal.y * (track.width * 0.62);
          const checkpointIndex = checkpointManager.checkpoints.indexOf(checkpoint) + 1;
          this.drawText(`CP${checkpointIndex} ${checkpoint.label}`, labelX, labelY, {
            size: 8,
            color,
            font: "'DM Mono', Consolas, monospace",
            weight: 500
          });
        }
      });
    }

    drawObstacle(obstacle, frozen = false) {
      obstacle.render(this.ctx, frozen);
    }

    drawFreezePickup(pickup) {
      const { ctx } = this;
      const pulse = 0.75 + Math.sin(pickup.elapsed * 5) * 0.2;
      ctx.save();
      ctx.translate(pickup.x, pickup.y);
      ctx.rotate(pickup.angle);
      ctx.shadowColor = "#62dfff";
      ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = `rgba(98, 223, 255, ${0.42 + pulse * 0.2})`;
      ctx.strokeStyle = "#d5fbff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, -5);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 14);
      ctx.lineTo(-8, 8);
      ctx.lineTo(-10, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawTimeFreezeEffects(game) {
      const { ctx } = this;
      const freeze = game.timeFreeze;
      const effects = game.freezeEffects;
      const urgency = freeze.active
        ? Math.max(0, 1 - freeze.remaining / 0.9)
        : 0;

      effects.render(ctx);
      ctx.save();
      if (freeze.active) {
        ctx.fillStyle = `rgba(42, 156, 255, ${0.025 + urgency * 0.025})`;
        ctx.fillRect(0, 0, 1000, 600);
        ctx.globalAlpha = 0.16 + urgency * 0.18;
        for (let band = 0; band < 5; band += 1) {
          const y = (freeze.elapsed * (55 + urgency * 90) + band * 131) % 600;
          const offset = Math.sin(freeze.elapsed * 9 + band * 2.2) * (5 + urgency * 18);
          ctx.fillStyle = band % 2 === 0 ? "#9deeff" : "#438eff";
          ctx.fillRect(offset, y, 1000, 1);
          ctx.fillRect(-offset, y + 2, 1000, 1);
        }

        ctx.globalAlpha = 0.2 + urgency * 0.25;
        ctx.strokeStyle = "#8beaff";
        ctx.lineWidth = 1.5;
        for (let ripple = 0; ripple < 2; ripple += 1) {
          const radius = 70 + ((freeze.elapsed * 95 + ripple * 150) % 330);
          ctx.beginPath();
          ctx.ellipse(game.player.x, game.player.y, radius, radius * 0.58, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      const drawPulse = (origin, remaining, duration, color, maxRadius) => {
        if (!origin || remaining <= 0) return;
        const progress = 1 - remaining / duration;
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 + (1 - progress) * 2;
        ctx.beginPath();
        ctx.ellipse(
          origin.x,
          origin.y,
          18 + progress * maxRadius,
          12 + progress * maxRadius * 0.58,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      };

      drawPulse(effects.activationOrigin, effects.activationRemaining, 0.72, "#74eaff", 142);
      drawPulse(effects.expirationOrigin, effects.expirationRemaining, 0.78, "#e4fbff", 108);
      drawPulse(effects.pickupOrigin, effects.pickupRemaining, 0.48, "#a8f5ff", 46);
      ctx.restore();
    }

    drawCollisionDebug(game) {
      const { ctx } = this;
      ctx.save();
      ctx.lineWidth = 2;
      for (const pickup of game.freezePowerUps.pickups) {
        if (!pickup.active) continue;
        const bounds = getAabb(pickup);
        ctx.strokeStyle = "#9deeff";
        ctx.strokeRect(bounds.left, bounds.top, bounds.width, bounds.height);
      }
      for (const obstacle of game.obstacleManager.obstacles) {
        const bounds = getAabb(obstacle);
        ctx.strokeStyle = "#ffbd72";
        ctx.strokeRect(bounds.left, bounds.top, bounds.width, bounds.height);
      }

      const playerBounds = getAabb(game.player);
      const hasContact = game.player.collisionState.wall
        || game.player.collisionState.obstacleIds.length > 0
        || game.player.collisionEvents.length > 0;
      ctx.strokeStyle = hasContact ? "#ff675f" : "#83e3f3";
      ctx.strokeRect(playerBounds.left, playerBounds.top, playerBounds.width, playerBounds.height);
      ctx.restore();
      this.drawText("HITBOX DEBUG  ·  H TO HIDE", 500, 108, {
        size: 10,
        color: "#83e3f3",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
    }

    drawText(text, x, y, options = {}) {
      const { ctx } = this;
      ctx.save();
      ctx.textAlign = options.align || "center";
      ctx.textBaseline = options.baseline || "middle";
      ctx.font = `${options.weight || 700} ${options.size || 20}px ${options.font || "'Barlow Condensed', Impact, sans-serif"}`;
      ctx.fillStyle = options.color || "#f0f3e8";
      if (options.shadow) {
        ctx.shadowColor = options.shadow;
        ctx.shadowBlur = options.shadowBlur || 12;
      }
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    drawPanel(x, y, width, height, alpha = 0.9) {
      const { ctx } = this;
      ctx.save();
      ctx.fillStyle = `rgba(15, 22, 23, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    drawButton(x, y, width, height, label, {
      accent = "#d3fb64",
      disabled = false,
      selected = false
    } = {}) {
      const { ctx } = this;
      this.drawPanel(x, y, width, height, disabled ? 0.44 : selected ? 0.96 : 0.82);
      ctx.save();
      ctx.strokeStyle = disabled ? "rgba(255,255,255,0.12)" : accent;
      ctx.lineWidth = selected ? 2 : 1;
      if (selected) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 10);
      ctx.stroke();
      ctx.restore();
      this.drawText(label, x + width / 2, y + height / 2, {
        size: height < 48 ? 8 : 11,
        color: disabled ? "#758078" : accent,
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
    }

    drawHud(game) {
      const { ctx } = this;
      const level = game.level;
      const damage = game.damageManager;
      this.drawPanel(22, 20, 214, 72, 0.86);
      this.drawText(level.name.toUpperCase(), 38, 39, {
        size: level.name.length > 20 ? 12 : 15,
        align: "left",
        color: level.accent
      });
      this.drawText(level.location, 38, 63, {
        size: 10,
        align: "left",
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      const healthRatio = damage.health / damage.maxHealth;
      const healthColor = healthRatio > 0.5
        ? "#d3fb64"
        : healthRatio > 0.25
          ? "#ffbd72"
          : "#ff675f";
      this.drawText("HP", 38, 81, {
        size: 8,
        align: "left",
        color: healthColor,
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(62, 77, 104, 8);
      ctx.fillStyle = healthColor;
      ctx.fillRect(62, 77, 104 * healthRatio, 8);
      if (damage.invulnerable) {
        ctx.strokeStyle = "#f0f3e8";
        ctx.lineWidth = 1;
        ctx.strokeRect(61.5, 76.5, 105, 9);
      }
      ctx.restore();
      const healthLabel = damage.invulnerable
        ? `SAFE ${damage.invulnerabilityRemaining.toFixed(1)}S`
        : game.level.healthDisplay === "points"
          ? `${Math.ceil(damage.health)}/${damage.maxHealth}`
          : `${Math.ceil(damage.health)}%`;
      this.drawText(healthLabel, 220, 81, {
        size: 8,
        align: "right",
        color: healthColor,
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });

      this.drawPanel(340, 20, 320, 84, 0.88);
      this.drawText(
        level.practice
          ? `PRACTICE  ·  LAP ${Math.min(game.lap, level.laps)} / ${level.laps}`
          : `LAP ${Math.min(game.lap, level.laps)} / ${level.laps}`,
        500,
        41,
        {
          size: 19,
          color: "#f0f3e8"
        }
      );
      this.drawText(
        level.practice
          ? `SCORE ${game.getCurrentScore().toLocaleString("en-US")}  ·  HITS ${game.damageManager.collisionCount}`
          : `SCORE ${game.getCurrentScore().toLocaleString("en-US")}  ·  POSITION ${game.positionText()}`,
        500,
        66,
        {
          size: 9,
          color: "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );
      if (level.practice) {
        this.drawText(
          `CHECKPOINT ${game.checkpointManager.reachedCount}/${game.checkpointManager.checkpoints.length}`,
          500,
          86,
          {
            size: 8,
            color: "#b8c2b9",
            font: "'DM Mono', Consolas, monospace",
            weight: 400
          }
        );
      } else {
        const timeRemaining = Math.max(0, Math.ceil((level.timeLimit ?? 120) - game.raceElapsed));
        const minutes = String(Math.floor(timeRemaining / 60)).padStart(2, "0");
        const seconds = String(timeRemaining % 60).padStart(2, "0");
        const timeText = `${minutes}:${seconds}`;
        const checkpointCount = game.checkpointManager.checkpoints.length;
        const checkpointText = checkpointCount > 0
          ? `  ·  CP ${game.checkpointManager.reachedCount}/${game.checkpointManager.checkpoints.length}`
          : "";
        this.drawText(
          `TIME ${timeText}  ·  HITS ${game.damageManager.collisionCount}${checkpointText}`,
          500,
          86,
          {
            size: 7,
            color: timeRemaining <= 15 ? "#ff675f" : "#b8c2b9",
            font: "'DM Mono', Consolas, monospace",
            weight: 400
          }
        );
      }

      this.drawPanel(764, 20, 214, 84, 0.86);
      this.drawText(`${Math.round(Math.abs(game.player.speed) * 0.62)}`, 805, 48, {
        size: 31,
        align: "left",
        color: level.accent
      });
      this.drawText("KM/H", 870, 54, {
        size: 10,
        align: "left",
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      this.drawText("RACE SPEED", 870, 72, {
        size: 8,
        align: "left",
        color: "#75837a",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      const freezeLabel = game.timeFreeze.state === "active"
        ? `ACTIVE ${game.timeFreeze.remaining.toFixed(1)}S`
        : game.timeFreeze.state === "recharging"
          ? `RECHARGING ${Math.ceil(game.timeFreeze.cooldownRemaining)}S`
          : game.timeFreeze.state === "depleted"
            ? "EMPTY"
            : "READY";
      const freezeColor = game.timeFreeze.state === "active"
        ? (game.timeFreeze.remaining < 0.8 && Math.floor(game.elapsed * 14) % 2 === 0
          ? "#f0f3e8"
          : "#62dfff")
        : game.timeFreeze.state === "ready"
          ? level.accent
          : "#9ca99e";
      this.drawText(freezeLabel, 870, 81, {
        size: 7,
        align: "left",
        color: freezeColor,
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      ctx.save();
      for (let charge = 0; charge < game.timeFreeze.maxCharges; charge += 1) {
        ctx.fillStyle = charge < game.timeFreeze.charges ? "#9deeff" : "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.arc(806 + charge * 12, 93, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(870, 90, 100, 6);
      ctx.fillStyle = freezeColor;
      ctx.fillRect(870, 90, 100 * game.timeFreeze.cooldownProgress, 6);
      ctx.restore();

      this.drawPanel(22, 525, 956, 42, 0.78);
      this.drawText("WASD / ARROWS", 42, 546, {
        size: 9,
        align: "left",
        color: "#d6dfd5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      this.drawText("SHIFT  HANDBRAKE", 365, 546, {
        size: 9,
        color: "#d6dfd5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      this.drawText("SPACE  TIME FREEZE", 555, 546, {
        size: 9,
        color: "#d6dfd5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      this.drawText("BACKSPACE  RESET CAR", 770, 546, {
        size: 9,
        color: "#d6dfd5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
      this.drawText("M  SOUND  ·  ESC  PAUSE", 958, 546, {
        size: 9,
        align: "right",
        color: "#d6dfd5",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }

    drawTrainingObjective(trainingState, checkpointManager, score) {
      const objectives = trainingState.objectives;
      const objective = objectives[trainingState.currentIndex];
      if (!objective) return;
      const completed = objectives.filter((item) => item.completed).length;
      const index = trainingState.currentIndex + 1;
      this.drawPanel(252, 113, 496, 72, 0.92);
      this.drawText(`OBJECTIVE 0${index} / 0${objectives.length}  ·  ${completed} DONE  ·  SCORE ${score}`, 500, 130, {
        size: 8,
        color: "#9deeff",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      this.drawText(objective.instruction, 500, 153, {
        size: 9,
        color: "#f0f3e8",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      const detail = objective.id === "observe"
        ? `WATCH ${trainingState.observationTime.toFixed(1)} / 0.8 SEC`
        : `CHECKPOINT ${checkpointManager.reachedCount} / ${checkpointManager.checkpoints.length}`;
      this.drawText(detail, 500, 173, {
        size: 8,
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
    }

    drawChallengeSequence(challengeState, currentLap = 1, lapCount = 1) {
      const sequences = challengeState.sequences;
      const sequence = sequences[challengeState.currentIndex];
      const completed = sequences.filter((item) => item.completed).length;
      this.drawPanel(252, 113, 496, 72, 0.92);
      if (!sequence) {
        this.drawText("ALL SEQUENCES CLEAR · REACH THE FINISH", 500, 140, {
          size: 10,
          color: "#d3fb64",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
        this.drawText(`CHECKPOINTS ${completed}/${sequences.length}  ·  FINISH THE LAP TO COMPLETE`, 500, 164, {
          size: 8,
          color: "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        });
        return;
      }

      this.drawText(
        `SEQUENCE 0${challengeState.currentIndex + 1} / 0${sequences.length}  ·  LAP ${String(sequence.lap ?? currentLap).padStart(2, "0")}/${String(lapCount).padStart(2, "0")}  ·  ${sequence.label}`,
        500,
        130,
        {
          size: 8,
          color: "#ffc078",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
      this.drawText(sequence.instruction, 500, 151, {
        size: 9,
        color: "#f0f3e8",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
      const freezeStatus = sequence.freezeActivated
        ? "LOGGED"
        : sequence.requiresFreeze === false
          ? "SAVE CHARGE"
          : "REQUIRED";
      this.drawText(
        `FREEZE ${freezeStatus}  ·  MULTIPLIER x${(sequence.multiplier ?? 1).toFixed(1)}  ·  HITS ${sequence.collisions}  ·  CP ${completed}/${sequences.length}`,
        500,
        173,
        {
          size: 8,
          color: sequence.freezeActivated ? "#62dfff" : "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );
    }

    drawTrainingNotice(notice, remaining) {
      if (!notice || remaining <= 0) return;
      this.drawPanel(337, 474, 326, 38, 0.88);
      this.drawText(notice.text, 500, 493, {
        size: 9,
        color: notice.color,
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });
    }

    drawBossBarrierStatus(bossBarrier) {
      this.drawPanel(252, 193, 496, 30, 0.9);
      if (!bossBarrier.active) {
        this.drawText("BOSS BARRIER DISABLED", 500, 212, {
          size: 8,
          color: "#ffbd72",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
        return;
      }

      const phaseCount = bossBarrier.movementPhases?.length ?? 0;
      const phaseNumber = bossBarrier.phaseIndex < 0 ? 1 : bossBarrier.phaseIndex + 1;
      const warning = bossBarrier.warningRemaining > 0
        ? ` · SHIFT ${bossBarrier.warningRemaining.toFixed(1)}S`
        : " · PHASE ACTIVE";
      this.drawText(
        `BOSS PHASE ${phaseNumber}/${phaseCount} · ${bossBarrier.phaseLabel || "INITIALIZING"}${warning}`,
        500,
        212,
        {
          size: 8,
          color: bossBarrier.warningRemaining > 0 ? "#ffbd72" : "#79f5ff",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
    }

    drawTrainingResults(result, bestRecord, levelIndex) {
      this.drawPanel(152, 88, 696, 426, 0.97);
      this.drawText(result.successful ? "LEVEL COMPLETE" : "TRAINING INCOMPLETE", 500, 125, {
        size: 37,
        color: result.successful ? "#d3fb64" : "#ffbd72"
      });
      const stars = Array.from({ length: 3 }, (_, index) => index < result.stars ? "★" : "☆").join("  ");
      this.drawText(stars, 500, 169, {
        size: 31,
        color: result.stars > 0 ? "#ffdc75" : "#829087"
      });
      const bestScore = bestRecord ? bestRecord.bestScore.toLocaleString("en-US") : "—";
      this.drawText(
        `SCORE  ${result.score.toLocaleString("en-US")}  ·  BEST  ${bestScore}`,
        500,
        209,
        {
          size: 12,
          color: "#f0f3e8",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
      this.drawText(
        `HEALTH  ${result.health}/${result.maxHealth}  ·  HITS  ${result.collisions}  ·  CHECKPOINTS  ${result.checkpoints}/${result.totalCheckpoints}`,
        500,
        233,
        {
          size: 9,
          color: "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );
      this.drawText(`ACHIEVEMENT  ${result.achievementStatus}`, 500, 254, {
        size: 8,
        color: result.successful ? "#d3fb64" : "#829087",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      });

      result.objectives.forEach((objective, index) => {
        const state = !objective.completed
          ? "INCOMPLETE"
          : objective.success
            ? "COMPLETE"
            : "COLLISION";
        const color = !objective.completed
          ? "#9ca99e"
          : objective.success
            ? "#d3fb64"
            : "#ffbd72";
        this.drawText(`${String(index + 1).padStart(2, "0")}  ${objective.instruction}`, 206, 268 + index * 23, {
          size: 8,
          align: "left",
          color: "#dce5d2",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        });
        this.drawText(state, 790, 268 + index * 23, {
          size: 8,
          align: "right",
          color,
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
      });

      this.drawButton(205, 405, 250, 58, `R  RESTART LEVEL 0${levelIndex + 1}`, {
        accent: "#dce5d2"
      });
      this.drawButton(
        545,
        405,
        250,
        58,
        result.successful && levelIndex < LEVELS.length - 1
          ? `ENTER  CONTINUE TO LEVEL 0${levelIndex + 2}`
          : result.successful
            ? "ENTER  TRACK SELECT"
            : "CONTINUE  LOCKED",
        {
          accent: result.successful ? "#d3fb64" : "#829087",
          disabled: !result.successful,
          selected: result.successful
        }
      );
      this.drawButton(400, 468, 200, 42, "LEVEL SELECTION", {
        accent: "#dce5d2"
      });
    }

    drawChallengeResults(
      result,
      bestRecord,
      level,
      levelIndex,
      victoryRemaining = 0,
      levelCount = 12
    ) {
      this.drawPanel(152, 88, 696, 426, 0.97);
      if (result.successful && level.finalChallenge && victoryRemaining > 0) {
        this.drawVictoryAnimation(victoryRemaining, level.accent);
      }
      this.drawText(
        result.successful
          ? (level.completionTitle || `${level.name.toUpperCase()} COMPLETE`)
          : "CHALLENGE INCOMPLETE",
        500,
        124,
        {
          size: result.successful ? 25 : 31,
          color: result.successful ? level.accent : "#ffbd72"
        }
      );
      const stars = Array.from({ length: 3 }, (_, index) => index < result.stars ? "★" : "☆").join("  ");
      this.drawText(stars, 500, 164, {
        size: 29,
        color: result.stars > 0 ? "#ffdc75" : "#829087"
      });
      const bestScore = bestRecord ? bestRecord.bestScore.toLocaleString("en-US") : "—";
      this.drawText(
        `SCORE  ${result.score.toLocaleString("en-US")}  ·  BEST  ${bestScore}`,
        500,
        201,
        {
          size: 12,
          color: "#f0f3e8",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
      const minutes = String(Math.floor(result.elapsed / 60)).padStart(2, "0");
      const seconds = String(Math.floor(result.elapsed % 60)).padStart(2, "0");
      this.drawText(
        `HEALTH  ${result.health}/${result.maxHealth}  ·  HITS  ${result.collisions}  ·  TIME  ${minutes}:${seconds}`,
        500,
        224,
        {
          size: 9,
          color: "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );
      this.drawText(
        `FREEZE CHARGES  ${result.freezeCharges}/${result.maxFreezeCharges}  ·  ACHIEVEMENT  ${result.achievementStatus}`,
        500,
        245,
        {
          size: 8,
          color: result.successful ? level.accent : "#b8c2b9",
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        }
      );
      result.sequences.forEach((sequence, index) => {
        const state = !sequence.completed
          ? "CHECKPOINT MISSED"
          : sequence.successful
            ? `CLEAR · ${sequence.freezeActivated ? "FREEZE USED" : "SAVED CHARGE"} · ${sequence.collisions} HITS`
            : "TIME FREEZE MISSED";
        const color = sequence.successful
          ? "#d3fb64"
          : sequence.completed
            ? "#ffbd72"
            : "#9ca99e";
        const y = 261 + index * 24;
        const multiplier = (sequence.multiplier ?? 1).toFixed(1);
        this.drawText(
          `${String(index + 1).padStart(2, "0")}  ${sequence.label}  x${multiplier}`,
          206,
          y,
          {
            size: 8,
            align: "left",
            color: "#dce5d2",
            font: "'DM Mono', Consolas, monospace",
            weight: 400
          }
        );
        this.drawText(state, 790, y, {
          size: 8,
          align: "right",
          color,
          font: "'DM Mono', Consolas, monospace",
          weight: 500
        });
      });
      this.drawText(
        `SEQUENCES +${result.sequencePoints}  ·  CLEAN +${result.cleanSequenceBonus}  ·  CHECKPOINTS +${result.checkpointPoints}  ·  HEALTH +${result.healthPoints}  ·  TIME +${result.timeBonus}  ·  HITS -${result.collisionPenalty}`,
        500,
        350,
        {
          size: 7,
          color: "#a9b5aa",
          font: "'DM Mono', Consolas, monospace",
          weight: 400
        }
      );

      this.drawButton(205, 405, 250, 58, `R  RESTART LEVEL 0${levelIndex + 1}`, {
        accent: "#dce5d2"
      });
      this.drawButton(
        545,
        405,
        250,
        58,
        result.successful
          ? levelIndex < levelCount - 1
            ? `ENTER  CONTINUE TO LEVEL 0${levelIndex + 2}`
            : "ENTER  TRACK SELECT"
          : "CONTINUE  LOCKED",
        {
          accent: result.successful ? level.accent : "#829087",
          disabled: !result.successful,
          selected: result.successful
        }
      );
      this.drawButton(400, 468, 200, 42, "LEVEL SELECTION", {
        accent: "#dce5d2"
      });
    }

    drawVictoryAnimation(remaining, color) {
      const progress = 1 - remaining / 2.8;
      const alpha = Math.max(0, 0.55 * (1 - progress));
      const { ctx } = this;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = 30 + progress * 150 + ring * 18;
        ctx.beginPath();
        ctx.ellipse(500, 128, radius, radius * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let spark = 0; spark < 12; spark += 1) {
        const angle = (Math.PI * 2 * spark) / 12;
        const radius = 54 + progress * 58;
        ctx.beginPath();
        ctx.arc(
          500 + Math.cos(angle) * radius,
          128 + Math.sin(angle) * radius * 0.36,
          2 + (spark % 3),
          0,
          Math.PI * 2
        );
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  Object.assign(__bundleExports, { Renderer });
};

__bundleRequire("src/main.js");
})();
