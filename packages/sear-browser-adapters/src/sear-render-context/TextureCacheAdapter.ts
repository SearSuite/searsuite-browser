export interface TextureEntry<Texture> {
  readonly height: number;
  readonly texture: Texture;
  readonly width: number;
}

/** Uploads or reuses an image for a single graphics context. */
export abstract class TextureCacheAdapter<Texture> {
  public abstract get(source: unknown): TextureEntry<Texture>;
}
