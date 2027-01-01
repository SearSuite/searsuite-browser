export interface AtlasGlyph {
  readonly advance: number;
  readonly ascent: number;
  readonly descent: number;
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  readonly width: number;
}

/** Per-font shaped run cache with an opaque texture handle. */
export abstract class GlyphAtlasAdapter<Texture> {
  public abstract measure(text: string): { readonly width: number };
  public abstract glyph(text: string): AtlasGlyph;
  public abstract bind(): Texture;
}
