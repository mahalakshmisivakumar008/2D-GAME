import { InputManager } from "./InputManager.js";
import { Renderer } from "../rendering/Renderer.js";

export class Engine {
  constructor(canvas, game, assets) {
    this.canvas = canvas;
    this.game = game;
    this.assets = assets;
    this.input = new InputManager(canvas);
    this.renderer = new Renderer(canvas, assets);
    this.running = false;
    this.lastTime = 0;
    this.frameRequest = 0;
    this.handleOrientationChange = () => this.resize();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    window.addEventListener("orientationchange", this.handleOrientationChange);
    this.resize();
  }

  resize() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(1000 * pixelRatio);
    this.canvas.height = Math.round(600 * pixelRatio);
    this.renderer.setPixelRatio(pixelRatio);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameRequest = requestAnimationFrame((time) => this.frame(time));
  }

  frame(time) {
    if (!this.running) return;
    const dt = Math.min((time - this.lastTime) / 1000, 1 / 30);
    this.lastTime = time;
    this.game.update(dt, this.input);
    this.renderer.beginFrame();
    this.game.render(this.renderer);
    this.input.endFrame();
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
