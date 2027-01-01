/** Browser implementations of SearSuite platform, rendering, input, text, and transport contracts.
 * @packageDocumentation
 */

export { WebPlatform } from "./web/sear-foundation-platform/WebPlatform";
export { WebXmlDocumentParser } from "./web/sear-foundation-platform/WebXmlDocumentParser";
export { WebXmlXPathEngine } from "./web/sear-foundation-platform/WebXmlXPathEngine";
export { WebXmlXPathEvaluator } from "./web/sear-foundation-platform/WebXmlXPathEvaluator";
export { WebFetchServiceClient } from "./web/sear-foundation-platform/WebFetchServiceClient";
export { WebFileDownload } from "./web/sear-foundation-platform/WebFileDownload";
export { WebUserInteractionService } from "./web/sear-foundation-user-interaction/WebUserInteractionService";

export { createWebRenderContext } from './web/sear-render-context/createWebRenderContext';
export { WebRenderContext } from "./web/sear-render-context/WebRenderContext";
export { WebSvgRenderContext } from "./web/sear-render-context/WebSvgRenderContext";
export { WebCanvasRenderContext } from "./web/sear-render-context/WebCanvasRenderContext";
export { WebWebGLRenderContext } from "./web/sear-render-context/WebWebGLRenderContext";
export { WebOffScreenCanvasRenderContext } from "./web/sear-render-context/WebOffScreenCanvasRenderContext";
export { WebHitCanvasRenderContext } from "./web/sear-render-context/WebHitCanvasRenderContext";
export { WebCursorEngine } from "./web/sear-render-cursor/WebCursorEngine";
export { WebEventRegistrar } from "./web/sear-render-event-engine/WebEventRegistrar";
export { WebKeyboardRouter } from "./web/sear-render-input/WebKeyboardRouter";
export { WebPointerCapture } from "./web/sear-render-input/WebPointerCapture";
export { writeWebClipboardFormat } from "./web/sear-render-input/writeWebClipboardFormat";
export { readWebClipboardFormat } from "./web/sear-render-input/readWebClipboardFormat";
export { WebTextInput } from "./web/sear-render-input/WebTextInput";
export { WebTextShaper } from "./web/sear-render-metrics/WebTextShaper";
export {
  createWebTextShaperContext,
  type WebTextShaperContext,
} from "./web/sear-render-metrics/WebTextShaperContext";
export { WebTextShaperError } from "./web/sear-render-metrics/WebTextShaperError";
export { WebScrollGestureAdapter } from "./web/sear-render-scroll/WebScrollGestureAdapter";
export { WebScroller } from "./web/sear-render-scroll/WebScroller";
export { WebSocketTransport } from "./web/sear-plugin-collab/WebSocketTransport";

export { createWebDocClipboardHtmlCodec } from "./web/doc-clipboard/WebDocClipboardHtmlCodec";

export { createWebEditorAdapters, createWebSheetRenderContexts } from './web/createWebEditorAdapters';
export { createWebTextShaper } from './web/sear-render-metrics/createWebTextShaper';
export { WebBaseBookNavigationView } from './web/base/WebBaseBookNavigationView';
export * from './sear-render-context/GlyphAtlasAdapter';
export * from './sear-render-context/TriangleRendererAdapter';
export * from './sear-render-context/TextureCacheAdapter';
export * from './sear-render-context/RasterResourceFactory';
export { createWebGLResources, WebGLResourceFactory, type WebGLResources } from './web/sear-render-context/webgl/WebGLResourceFactory';
