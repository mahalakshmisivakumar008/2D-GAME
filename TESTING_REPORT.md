# Integration and Performance Test Report

**Run date:** 2026-12-09  
**Result:** Pass. No gameplay or runtime defect was found during the checks below.

## Test environment

- Game served locally over HTTP in a Chromium-based browser.
- Canvas resolution: 1000 x 600.
- No dependencies or build step were required.
- Browser LocalStorage was saved and restored around tests that changed campaign data.

## Functional coverage

| Area | Result |
| --- | --- |
| Startup and assets | The game loaded without page errors. All five SVG assets loaded with nonzero dimensions; the player sprite rendered visible pixels. |
| Driving and boundaries | Acceleration, braking, steering, and road-boundary constraints behaved as expected. |
| Obstacles and freeze | All four level configurations were checked for obstacle motion and freeze/resume behavior. Freeze duration, cooldown, and charge limits matched each level's configuration. |
| Collisions and damage | AABB overlap and separation, simultaneous obstacle contacts, wall contact, damage, invulnerability, and repeat-contact suppression passed. |
| Other gameplay systems | Checkpoint wraparound, pickups and charge caps, level timers, Level 1's untimed practice mode, game-over transitions, Level 4 boss persistence/phases, dynamic obstacle spawning, and synchronized obstacle timing passed. |
| Scoring and progression | Collision score penalties were applied; a failed challenge awarded no stars and did not save a completion or unlock the next level. |
| Campaign completion | A deterministic campaign scenario completed all four levels, saved progression, unlocked the next level after each success, and reached the Level 4 victory state. |
| Responsive rendering | The canvas fit viewports of 1280 x 800, 390 x 844, 844 x 390, and 320 x 640. |
| Browser UI smoke test | The home screen, level-selection navigation, Level 1 introduction, keyboard Time Freeze activation, pause, and resume were exercised without browser page errors. |

### Deterministic campaign results

| Level | Score | Stars |
| --- | ---: | ---: |
| Beginner Training Road | 1,000 | 3 |
| Moving Blocker Challenge | 2,165 | 3 |
| Advanced Freeze Challenge | 2,683 | 3 |
| Ultimate Time Freeze Challenge | 4,767 | 3 |

The campaign scenario used the real game update and progression/result logic, but moved the test kart directly to checkpoints and disabled hazards in Levels 2-4 to make progression deterministic. It verifies campaign transitions and persistence; it is not a continuous manual playthrough. Driving, hazards, collisions, and freeze behavior were tested separately.

## Performance observations

- Level 4 rendered 180 Canvas frames at 1000 x 600 in an average of **1.647 ms per frame** after the static track layer was cached. The cached layer was reused.
- Observed animation-frame intervals had a **16.7 ms median** and **16.9 ms p95**; one sample exceeded 34 ms.
- JavaScript heap usage increased by approximately **0.79 MB** over the short benchmark. No forced garbage collection was used, so this is not a leak measurement.
- The game uses a capped 60 Hz update, a device-pixel-ratio cap, cached static track artwork, and bounded particle collections.

## Limitations

- Results are from a local browser run, not a cross-browser or long-duration soak test.
- The campaign completion was deterministic automation rather than a human-driven full run.
- Performance and memory figures are environment-specific measurements, not guarantees for every device.
- The level-selection smoke test verified navigation, but did not independently verify every locked-card label.

No changes to the game engine were needed for this test pass. The project keeps its JavaScript consolidated in `game.js`, as previously requested.
