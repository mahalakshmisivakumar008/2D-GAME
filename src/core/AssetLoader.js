export class AssetLoader {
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
