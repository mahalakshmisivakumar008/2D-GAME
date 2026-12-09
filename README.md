# Neon Apex

A self-contained, single-screen HTML5 Canvas racing game with four playable tracks,
broad roads, mostly straight sections, and gentle corners.
All game code is consolidated in one JavaScript file, with no build step or
external runtime dependencies.
Level 1, Beginner Training Road, is a no-timer practice lap with a guided tutorial,
two slow-moving obstacles, three health points, and an unlimited Time Freeze ability.
Its five sequential objectives use track checkpoints to teach driving, observing
hazard movement, freezing obstacles, avoiding collisions, and finishing the lap.
Successful completion awards up to three stars, saves the best score, and unlocks
Level 2 in browser storage.
Level 2, Moving Blocker Challenge, is a one-lap race on a wider copper-toned
circuit with three well-spaced, slower-moving hazards. Three checkpointed
sequences teach reading cross-axis movement, timing a gate, and following an
alternating passage. Collisions reduce health and score. Finish within 120 seconds to earn
up to three stars and unlock Level 3. Time Freeze lasts four seconds with a
six-second cooldown, and moving hazards show warning flashes and direction arrows.
Level 3, Advanced Freeze Challenge, is a one-lap race through four hazards on a
wider cryogenic circuit. A moving gate, rotating and path-sliding barriers, and
a final moving gate challenge two health points and a 100-second limit. Cyan
warning lights pulse around each obstacle zone; Time Freeze lasts three seconds
with an eight-second cooldown. Three checkpointed sequences increase the score
multiplier; freeze the opening and final gates, and conserve a charge through
the rotating/sliding sequence.
Level 4, Ultimate Time Freeze Challenge, is a four-lap race with five placed
hazards on a wide neon circuit. Each lap has its own checkpointed sequence:
moving gate entry, rotating and sliding lanes, rapid reversals, then a final boss
barrier. Dynamic hazards can replenish cleared obstacles without exceeding five
active hazards. The boss cycles through warned lateral, longitudinal, and
rotating phases; save a Time Freeze charge for the final crossing. The challenge
allows two health points, a 90-second timer, and three starting charges; each
freeze lasts two seconds with a ten-second cooldown.
The victory screen reports score, stars, remaining health and charges,
completion time, and achievement status, with a brief victory animation.

## Run locally

Serve this folder over HTTP:

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000` in a modern browser.

## Controls

- **Arrow keys / WASD:** accelerate, brake, and steer
- **Space:** freeze obstacle movement (5 seconds / 3-second cooldown on Level 1; 4 seconds / 6-second cooldown on Level 2; 3 seconds / 8-second cooldown on Level 3; 2 seconds / 10-second cooldown on Level 4, with three starting charges)
- **Shift:** handbrake
- **H:** toggle collision hitbox debug display
- **Backspace:** reset your car to the start line
- **Escape / P:** pause or resume
- **R:** restart the current race
- **Q:** return to track selection while paused
- **Left / Right:** choose an unlocked track in level selection
- **1–4:** quick-start an unlocked track from the menu
- **Enter / Space:** open level selection, start a selected level, continue after a successful result, or retry after game over
- **M:** toggle sound effects; the setting is saved in browser storage
- **Mouse / touch:** activate menu, track-selection, pause, and result-screen buttons
- **Escape on result screens:** return to track selection

## Project layout

- `game.js` — all game logic, rendering, input, assets, audio, and startup code
- `index.html`, `style.css` — page shell and responsive canvas layout
- `assets/` — player and obstacle sprites
- `TESTING_REPORT.md` — integration coverage, campaign results, and performance observations

The engine uses a capped 60 Hz fixed-step update inside `requestAnimationFrame`,
then renders once per frame. Static track artwork is cached per track; animated
road markings and car/HUD layers are drawn separately. The game states are
`MENU`, `LEVEL_INTRO`, `PLAYING`, `PAUSED`, `GAME_OVER`, and `LEVEL_COMPLETE`.

The player car sprite is loaded from `assets/player-car.svg`. Player movement
uses delta-time-based arcade acceleration, responsive braking, smooth steering,
grip, and
coasting friction. It stays within road clearance and adds throttle glow,
steering animation, brake lights, and tire smoke under hard braking or sliding.

Each track has its own obstacle layout and difficulty profile. Road blockers,
traffic barriers, sliding hazards, and rotating barriers are loaded from
`assets/` and managed independently. Ordinary hazards are removed after
collisions; Level 4's phased boss barrier persists after impact so it remains
available for the final-lap sequence. Player and obstacle sprites use
configurable AABB hitboxes; wall and obstacle contacts are tracked per
collision entry, and simultaneous obstacles are resolved together.
Press **H** during a race to visualize the hitboxes. Obstacles support
horizontal, vertical, lateral, alternating, oscillating, path-based, and
synchronized movement, with warning flashes before moving hazards activate.
Time Freeze affects obstacle motion and spawning without pausing the race.
Collect glowing ice cores on each track to refill charges, up to three.
Activation, countdown, and expiration use blue obstacle glows, ice particles,
screen ripples, and synthesized sound cues. Charge and cooldown values are
configurable in `game.js`; Beginner Training Road instead has an
unlimited-use freeze with its own cooldown.
Obstacle impacts reduce kart health, increment the hit counter, trigger
temporary invulnerability, and use collision sparks, screen shake, and safe
repositioning. Four unprotected damage events end the race; simultaneous
obstacle contacts count individually but apply damage once on the standard
tracks. Beginner Training Road instead uses three health points and has no time
limit or rival karts. Its intro and sequential driving, observation, Time Freeze,
collision-avoidance, and finish-line objectives appear in the HUD. Checkpoints,
health, hits, and score are tracked through the run. The completion screen
displays objective results, health, score, and stars, and offers retry or
continue. Level unlocks, best scores, stars, career statistics, and derived
achievement badges persist through the progress record in browser local
storage. The sound preference is stored separately so changing it never resets
campaign progress. The main menu opens a dedicated track-selection screen; pause
and game-over screens provide clickable resume, restart, and navigation buttons.
