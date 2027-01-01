# @searsuite/sear-browser-adapters

Browser rendering, input, text shaping and host-service implementations for SearSuite. Version `0.0.1` is available on npm.

See the [complete npm Quickstart](https://searsuite.com/docs/quickstart/#browser-adapters) and [standalone examples](https://github.com/SearSuite/searsuite-browser/tree/main/examples/npm). Their application-owned `src/browser-host.ts` combines these exports into a reusable `createBrowserAdapters(canvas)` helper for Sheet/Workbook. That helper is defined in the example, not exported by this package.

The selected Canvas comes from the corresponding HTML page. Each editor mount creates fresh contexts, and its environment callback binds the Canvas and input event sources to the editor-local container. Individual adapter exports remain available for custom hosts. A `WebSocketTransport` registration supplies a client implementation; connecting a collaboration service is a separate host action.

Doc surfaces translate browser coordinates into local positions once, then route input to the editor's `PointerPlugin`. Register feature handlers with the injected plugin. `ViewportPlugin` shares host size notifications, and `ZoomPlugin` routes gestures to the active view's zoom command. Supply browser sizes in CSS pixels and keep the raster density separate.

Repository: [searsuite-browser/packages/sear-browser-adapters](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-browser-adapters).

See the [repository README](https://github.com/SearSuite/searsuite-browser#readme) for setup and contribution guidance.

Document hosts can register `createWebDocClipboardHtmlCodec()` in an editor-local `DocClipboardCodecRegistry`. The codec parses inert HTML into portable schemas; `WebTextInput` can supplement a trusted text-only paste with a requested web custom format when the original input target is still active and the plain text matches. It transfers native formats and does not own document edits.

Source-based hosts can compose `createWebEditorAdapters(target)` with `createWebSheetRenderContexts(createRenderContext)` or a Doc render-context factory. Hosts with separately focusable editor surfaces may pass `{ keyboardEventTarget: target }` to scope keyboard routing to that surface. Choose optional host services and toolbar contributions in the application. BaseBook hosts supply `WebBaseBookNavigationView` through `views.navigation` to produce the visible table and view rows as `FixBoxNode` and `LabelNode` instances. The render engine owns the drawing surface.

### Render platform

Pass the editor's platform to every backend, for example `createRenderContext: (platform) => createWebRenderContext(canvas, 'canvas', platform)`. The third argument is required for Canvas, SVG and WebGL. A standalone browser host can explicitly supply `new WebPlatform()`. Omission fails before any drawing device is requested.

### WebGL resources

Use `createWebRenderContext(canvas, 'webgl', platform)` to select the standard WebGL renderer and its readback-optimized hit layer. The low-level constructor now requires an explicit resource factory as its third argument. To migrate a direct call that previously omitted it, pass `createWebGLResources()`.

Custom providers must implement `renderer`, `textures`, `atlas` and `hitContext`. The context and its clones use that same provider. Each call to `hitContext(owner, width, height, platform)` must return a render context for the supplied dimensions. A missing `hitContext` method is rejected before device allocation. An empty result fails at hit-layer creation. Hosts that want the standard readback layer alongside custom drawing resources can pass `createWebGLResources().hitContext` as their provider's `hitContext` method.
