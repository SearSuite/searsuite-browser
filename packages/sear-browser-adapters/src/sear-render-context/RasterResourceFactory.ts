import type { Platform } from '@searsuite/sear-foundation-platform';
import type { RenderContext } from '@searsuite/sear-render-context';
import type { GlyphAtlasAdapter } from './GlyphAtlasAdapter';
import type { TextureCacheAdapter } from './TextureCacheAdapter';
import type { RasterColor, TriangleRendererAdapter } from './TriangleRendererAdapter';

/** Resources are created per target, even when a context is cloned. */
export abstract class RasterResourceFactory<Device, Owner, Texture> {
  /** Creates the readback target for this surface using its owning host and platform. */
  public abstract hitContext(owner: Owner, width: number, height: number, platform?: Platform): RenderContext;
  public abstract renderer(device: Device): TriangleRendererAdapter<Texture>;
  public abstract textures(device: Device): TextureCacheAdapter<Texture>;
  public abstract atlas(device: Device, font: string, owner: Owner, color?: RasterColor): GlyphAtlasAdapter<Texture>;
}
