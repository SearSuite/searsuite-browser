import type { SheetEditorAdapters } from "@searsuite/sear-assembly-setup";
import {
  WebCanvasRenderContext,
  WebPlatform,
  WebSocketTransport,
  createWebEditorAdapters,
  createWebSheetRenderContexts,
} from "@searsuite/sear-browser-adapters";
import {
  WebFormulaBar,
  WebSheetAdapterDefaults,
  WebToolbar,
} from "@searsuite/sear-plugin-web-toolbar";

/** Supplies the browser adapters selected by the application. */
export function createBrowserAdapters(canvas: HTMLCanvasElement): SheetEditorAdapters {
  return {
    ...WebSheetAdapterDefaults,
    ...createWebEditorAdapters(canvas),
    createRenderContexts: () => createWebSheetRenderContexts(
      () => new WebCanvasRenderContext(canvas, false, new WebPlatform())
    ),
    collabTransport: WebSocketTransport,
    toolbar: WebToolbar,
    formulaBar: WebFormulaBar,
  };
}
