const PREVENT_DEFAULT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Backspace",
  "Space"
]);

export class InputManager {
  constructor(target) {
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.target = target;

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
    };

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    this.target.addEventListener("pointerdown", () => this.target.focus());
  }

  isDown(...codes) {
    return codes.some((code) => this.keysDown.has(code));
  }

  wasPressed(...codes) {
    return codes.some((code) => this.keysPressed.has(code));
  }

  endFrame() {
    this.keysPressed.clear();
  }

  destroy() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
  }
}
