export const GAME_STATES = Object.freeze({
  MENU: "MENU",
  LEVEL_INTRO: "LEVEL_INTRO",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
  LEVEL_COMPLETE: "LEVEL_COMPLETE"
});

export class StateManager {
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
