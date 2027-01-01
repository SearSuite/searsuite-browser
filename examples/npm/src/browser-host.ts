import { SearWebBottomBar, type SheetBottomBarAdapter, type SearWebBottomBarMountOptions } from "@searsuite/sear-plugin-web-sheet-tabbar";
import { Injectable } from "@searsuite/sear-foundation-di";
import type { SheetEditorAdapters } from "@searsuite/sear-assembly-setup";
import {
  WebCanvasRenderContext,
  BrowserPlatform,
  WebSocketTransport,
  createWebEditorAdapters,
  createWebSheetRenderContexts,
} from "@searsuite/sear-browser-adapters";
import {
  WebFormulaBar,
  WebNameBoxNavigationSymbol,
  WebSheetAdapterDefaults,
  SearWebToolbar,
} from "@searsuite/sear-plugin-web-toolbar";

type HostPlatform = InstanceType<SheetEditorAdapters["platform"]>;

/** The published runtime constructs a platform per container. Only the host owns the shared instance. */
function borrowPlatform(host: HostPlatform): SheetEditorAdapters["platform"] {
  class BorrowedPlatform implements HostPlatform {
    requestAnimationFrame = host.requestAnimationFrame.bind(host);
    cancelAnimationFrame = host.cancelAnimationFrame.bind(host);
    setTimeout = host.setTimeout.bind(host);
    clearTimeout = host.clearTimeout.bind(host);
    setInterval = host.setInterval.bind(host);
    clearInterval = host.clearInterval.bind(host);
    now = host.now.bind(host);
    currentDateTime = host.currentDateTime.bind(host);
    queueMicrotask = host.queueMicrotask.bind(host);
    warn = host.warn.bind(host);
    createId = host.createId.bind(host);
    toLowerCase = host.toLowerCase.bind(host);
    addEventListener = host.addEventListener.bind(host);
    observeResize = host.observeResize.bind(host);
    readViewOffset = host.readViewOffset.bind(host);
  }
  Injectable()(BorrowedPlatform);
  return BorrowedPlatform;
}

/** Select the platform once, before the published editor calls its zero-argument rendering factory. */
export function createBrowserAdapters(
  canvas: HTMLCanvasElement,
  platform: HostPlatform = new BrowserPlatform(),
): SheetEditorAdapters & { readonly platformInstance: HostPlatform } {
  const browser = createWebEditorAdapters(canvas);
  return {
    ...WebSheetAdapterDefaults,
    ...browser,
    platform: borrowPlatform(platform),
    platformInstance: platform,
    registerEnvironment(container) {
      // The published helper overwrites existing input bindings and takes ownership of DOM targets.
      const scroll = browser.scroller.ContainerSymbol;
      if (!container.hasBinding(scroll)) container.registerBorrowedInstance(scroll, canvas);
      const keyboard = browser.keyboardRouter.eventTargetSymbol;
      const pointer = browser.pointerCapture.eventTargetSymbol;
      if (!container.hasBinding(keyboard)) container.registerBorrowedInstance(keyboard, canvas.ownerDocument);
      if (!container.hasBinding(pointer)) container.registerBorrowedInstance(pointer, canvas.ownerDocument);
      // The published formula bar requires a binding even without cross-sheet name navigation.
      if (!container.hasBinding(WebNameBoxNavigationSymbol)) {
        container.registerInstance(WebNameBoxNavigationSymbol, undefined);
      }
    },
    createRenderContexts: () => createWebSheetRenderContexts(
      () => new WebCanvasRenderContext(canvas, false, platform)
    ),
    collabTransport: WebSocketTransport,
    toolbar: SearWebToolbar,
    formulaBar: WebFormulaBar,
  };
}

/** Bind the controls provided by the published packages at the same boundary. */
export function createWorkbookControls(platform: HostPlatform): SheetBottomBarAdapter<HTMLElement, SearWebBottomBarMountOptions> {
  return new SearWebBottomBar(platform);
}
