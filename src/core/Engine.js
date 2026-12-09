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
