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
