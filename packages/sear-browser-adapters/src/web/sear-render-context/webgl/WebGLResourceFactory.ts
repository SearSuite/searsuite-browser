import type { Platform } from '@searsuite/sear-foundation-platform';
import type { RenderContext } from '@searsuite/sear-render-context';
import { WebCanvasRenderContext } from '../WebCanvasRenderContext';
import { RasterResourceFactory } from '../../../sear-render-context/RasterResourceFactory';
import { WebGLGlyphAtlas } from './WebGLGlyphAtlas';
import { WebGLNativeRenderer } from './WebGLNativeRenderer';
import { WebGLTextureCache } from './WebGLTextureCache';

export type WebGLResources = RasterResourceFactory<WebGLRenderingContext, Document, WebGLTexture>;

export class WebGLResourceFactory extends RasterResourceFactory<WebGLRenderingContext, Document, WebGLTexture> {
  public hitContext(owner: Document, width: number, height: number, platform?: Platform): RenderContext {
    const canvas = owner.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return new WebCanvasRenderContext(canvas, true, platform);
  }

  public renderer(device: WebGLRenderingContext): ReturnType<WebGLResources['renderer']> {
    return new WebGLNativeRenderer(device);
  }

  public textures(device: WebGLRenderingContext): ReturnType<WebGLResources['textures']> {
    return new WebGLTextureCache(device);
  }

  public atlas(...args: Parameters<WebGLResources['atlas']>): ReturnType<WebGLResources['atlas']> {
    return new WebGLGlyphAtlas(...args);
  }
}

/** A fresh factory keeps resource ownership local to the supplied context and its clones. */
export function createWebGLResources(): WebGLResources {
  return new WebGLResourceFactory();
}
