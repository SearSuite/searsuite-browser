export interface RasterClip {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

export type RasterColor = readonly [number, number, number, number];

/** Low-level raster operations for a single render target. */
export abstract class TriangleRendererAdapter<Texture> {
  public abstract resize(width: number, height: number): void;
  public abstract clear(clip: RasterClip): void;
  public abstract solid(vertices: readonly number[], color: RasterColor, clip: RasterClip | null): void;
  public abstract textured(vertices: readonly number[], texture: Texture, color: RasterColor, clip: RasterClip | null): void;
}
