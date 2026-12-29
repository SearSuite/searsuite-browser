import { type RenderContext } from '@searsuite/sear-render-context';
import { WebTextShaper } from './WebTextShaper';
import { createWebTextShaperContext } from './WebTextShaperContext';

/** Creates a browser shaper for an editor's render context. */
export function createWebTextShaper(context: RenderContext): WebTextShaper {
  return new WebTextShaper(createWebTextShaperContext(context));
}
