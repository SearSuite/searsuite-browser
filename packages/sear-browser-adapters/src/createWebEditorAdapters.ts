import { type Container } from '@searsuite/sear-foundation-di';
import { type RenderContext } from '@searsuite/sear-render-context';
import { Scroller } from '@searsuite/sear-render-scroll';
import { BrowserPlatform } from './sear-foundation-platform/BrowserPlatform';
import { WebCursorEngine } from './sear-render-cursor/WebCursorEngine';
import { WebEventRegistrar } from './sear-render-event-engine/WebEventRegistrar';
import { WebKeyboardRouter } from './sear-render-input/WebKeyboardRouter';
import { WebPointerCapture } from './sear-render-input/WebPointerCapture';
import { WebTextInput } from './sear-render-input/WebTextInput';
import { WebScroller } from './sear-render-scroll/WebScroller';

/** Shared browser environment bindings for an editor-owned render surface. */
export function createWebEditorAdapters(
  target: HTMLElement | SVGElement,
  options?: { readonly keyboardEventTarget?: EventTarget },
) {
  return {
    platform: BrowserPlatform,
    scroller: WebScroller,
    eventRegistrar: WebEventRegistrar,
    textInput: WebTextInput,
    keyboardRouter: WebKeyboardRouter,
    pointerCapture: WebPointerCapture,
    cursorEngine: WebCursorEngine,
    registerEnvironment(container: Container) {
      container.registerInstance(Scroller.ContainerSymbol, target);
      container.registerInstance(WebKeyboardRouter.eventTargetSymbol, options?.keyboardEventTarget ?? target.ownerDocument);
      container.registerInstance(WebPointerCapture.eventTargetSymbol, target.ownerDocument);
    },
  };
}

/** Creates the three contexts required for Sheet rendering from a host-selected backend. */
export function createWebSheetRenderContexts(createRenderContext: () => RenderContext) {
  const renderContext = createRenderContext();
  return {
    renderContext,
    offScreenRenderContext: renderContext.cloneNode(),
    hitRenderContext: renderContext.createHitNode(),
  };
}
