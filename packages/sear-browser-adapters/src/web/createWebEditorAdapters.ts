import type { Platform } from '@searsuite/sear-foundation-platform';
import type { SheetEditorAdapters } from '@searsuite/sear-assembly-setup';
import { type RenderContext } from '@searsuite/sear-render-context';
import { Scroller } from '@searsuite/sear-render-scroll';
import { WebPlatform } from './sear-foundation-platform/WebPlatform';
import { WebCursorEngine } from './sear-render-cursor/WebCursorEngine';
import { WebEventRegistrar } from './sear-render-event-engine/WebEventRegistrar';
import { WebKeyboardRouter } from './sear-render-input/WebKeyboardRouter';
import { WebPointerCapture } from './sear-render-input/WebPointerCapture';
import { WebTextInput } from './sear-render-input/WebTextInput';
import { WebScrollGestureAdapter } from './sear-render-scroll/WebScrollGestureAdapter';
import { WebScroller } from './sear-render-scroll/WebScroller';

type EditorEnvironment = Required<Pick<SheetEditorAdapters,
  'platform' | 'scroller' | 'scrollGestures' | 'eventRegistrar' | 'textInput' | 'keyboardRouter' |
  'pointerCapture' | 'cursorEngine' | 'registerEnvironment'>> & Pick<SheetEditorAdapters, 'platformInstance'>;

/** Shared browser environment bindings for an editor-owned render surface. */
export function createWebEditorAdapters(
  target: HTMLElement | SVGElement,
  options?: { readonly keyboardEventTarget?: EventTarget; readonly platform?: Platform },
): EditorEnvironment {
  const platformInstance = options?.platform;
  return {
    platform: WebPlatform,
    ...(platformInstance && { platformInstance }),
    scroller: WebScroller,
    scrollGestures: WebScrollGestureAdapter,
    eventRegistrar: WebEventRegistrar,
    textInput: WebTextInput,
    keyboardRouter: WebKeyboardRouter,
    pointerCapture: WebPointerCapture,
    cursorEngine: WebCursorEngine,
    registerEnvironment(container) {
      // Input sources belong to the host. An outer environment may already have scoped them.
      if (!container.hasBinding(Scroller.ContainerSymbol)) {
        container.registerBorrowedInstance(Scroller.ContainerSymbol, target);
      }
      if (!container.hasBinding(WebKeyboardRouter.eventTargetSymbol)) {
        container.registerBorrowedInstance(WebKeyboardRouter.eventTargetSymbol, options?.keyboardEventTarget ?? target.ownerDocument);
      }
      if (!container.hasBinding(WebPointerCapture.eventTargetSymbol)) {
        container.registerBorrowedInstance(WebPointerCapture.eventTargetSymbol, target.ownerDocument);
      }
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
