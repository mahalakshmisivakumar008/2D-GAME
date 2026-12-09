import { AssetLoader } from "./core/AssetLoader.js";
import { Engine } from "./core/Engine.js";
import { RacingGame } from "./game/RacingGame.js";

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
