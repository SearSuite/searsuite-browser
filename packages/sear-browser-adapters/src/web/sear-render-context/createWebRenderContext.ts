import type { Platform } from '@searsuite/sear-foundation-platform';
import type { RenderContext } from '@searsuite/sear-render-context';
import { SearError } from '@searsuite/sear-foundation-error';
import { WebCanvasRenderContext } from './WebCanvasRenderContext';
import { WebSvgRenderContext } from './WebSvgRenderContext';
import { createWebGLResources } from './webgl/WebGLResourceFactory';
import { WebWebGLRenderContext } from './WebWebGLRenderContext';

/** Selects the rendering backend once at the host boundary. */
export function createWebRenderContext(
  target: Element,
  renderer: 'canvas' | 'svg' | 'webgl',
  platform: Platform,
): RenderContext {
  if (!platform) throw new SearError('A platform adapter is required to create a Web render context.');
  switch (renderer) {
    case 'svg': return new WebSvgRenderContext(target as SVGSVGElement, platform);
    case 'canvas': return new WebCanvasRenderContext(target as HTMLCanvasElement, false, platform);
    case 'webgl': return new WebWebGLRenderContext(target, platform, createWebGLResources());
  }
}
