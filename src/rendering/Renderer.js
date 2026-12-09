import { getAabb } from "../game/collision.js";

export class Renderer {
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

    drawLoop(track.width + 16, "#dce5d2");
    drawLoop(track.width, "#343b3c");
    drawLoop(track.width - 12, level.surface);
    drawLoop(2, "rgba(255,255,255,0.12)", [13, 15]);

    for (let i = 0; i < 14; i += 1) {
      const y = 418 + i * 2.5;
      ctx.fillStyle = i % 2 ? "#f5f2e8" : "#df584f";
      ctx.fillRect(267 + i * 2.4, y, 3, 12);
      ctx.fillRect(730 - i * 2.4, y, 3, 12);
    }

    this.drawFinishZone(track, ctx);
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

    this.drawPanel(391, 20, 218, 72, 0.86);
    this.drawText(
      level.practice
        ? `PRACTICE  ·  LAP ${Math.min(game.lap, level.laps)} / ${level.laps}`
        : `LAP ${Math.min(game.lap, level.laps)} / ${level.laps}`,
      500,
      42,
      {
        size: 19,
        color: "#f0f3e8"
      }
    );
    this.drawText(
      level.practice
        ? `SCORE ${String(game.getTrainingScore()).padStart(4, "0")}  ·  HITS ${game.damageManager.collisionCount}`
        : `POSITION  ${game.positionText()}  ·  HITS ${game.damageManager.collisionCount}`,
      500,
      68,
      {
        size: 11,
        color: "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      }
    );
    if (level.practice) {
      this.drawText(
        `CHECKPOINT ${game.checkpointManager.reachedCount}/${game.checkpointManager.checkpoints.length}`,
        500,
        82,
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
      this.drawText(`TIME ${timeText}${checkpointText}`, 500, 82, {
        size: 8,
        color: timeRemaining <= 15 ? "#ff675f" : "#b8c2b9",
        font: "'DM Mono', Consolas, monospace",
        weight: 400
      });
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
    this.drawText("ESC  PAUSE", 958, 546, {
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

  drawTrainingResults(result, bestRecord) {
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

    this.drawPanel(205, 405, 250, 58, 0.94);
    this.drawText("R  RETRY LEVEL 1", 330, 434, {
      size: 12,
      color: "#dce5d2",
      font: "'DM Mono', Consolas, monospace",
      weight: 500
    });
    this.drawPanel(545, 405, 250, 58, result.successful ? 0.94 : 0.62);
    this.drawText(
      result.successful ? "ENTER  CONTINUE TO LEVEL 2" : "CONTINUE  LOCKED",
      670,
      434,
      {
        size: 10,
        color: result.successful ? "#d3fb64" : "#829087",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      }
    );
    this.drawText("ESC  TRACK SELECT", 500, 489, {
      size: 8,
      color: "#a9b5aa",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
    });
  }

  drawChallengeResults(result, bestRecord, level, levelIndex, victoryRemaining = 0) {
    this.drawPanel(152, 88, 696, 426, 0.97);
    if (result.successful && level.finalChallenge && victoryRemaining > 0) {
      this.drawVictoryAnimation(victoryRemaining, level.accent);
    }
    this.drawText(
      result.successful ? `${level.name.toUpperCase()} COMPLETE` : "CHALLENGE INCOMPLETE",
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

    this.drawPanel(205, 405, 250, 58, 0.94);
    this.drawText(`R  RETRY LEVEL ${levelIndex + 1}`, 330, 434, {
      size: 12,
      color: "#dce5d2",
      font: "'DM Mono', Consolas, monospace",
      weight: 500
    });
    this.drawPanel(545, 405, 250, 58, result.successful ? 0.94 : 0.62);
    this.drawText(
      result.successful
        ? levelIndex < 3 ? `ENTER  CONTINUE TO LEVEL ${levelIndex + 2}` : "ENTER  TRACK SELECT"
        : "CONTINUE  LOCKED",
      670,
      434,
      {
        size: 10,
        color: result.successful ? level.accent : "#829087",
        font: "'DM Mono', Consolas, monospace",
        weight: 500
      }
    );
    this.drawText("ESC  TRACK SELECT", 500, 489, {
      size: 8,
      color: "#a9b5aa",
      font: "'DM Mono', Consolas, monospace",
      weight: 400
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
