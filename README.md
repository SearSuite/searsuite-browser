# SearSuite Browser

Browser implementations of the platform-neutral SearSuite contracts. Keep this repository beside `searsuite` when developing locally.

## Browser examples

The browser examples require matching Core and Browser builds that export `WebPlatform`, `WebToolbar` and `WebBottomBar`. The npm 0.0.9 release lacks these exports. Use the source builds for browser development until the next release.

The [example host](examples/npm/src/browser-host.ts) composes `createWebEditorAdapters` and `createWebSheetRenderContexts` for Sheet and Workbook. The [Quickstart](https://searsuite.com/docs/quickstart/#browser-adapters) embeds these files. For BaseBook, pass `WebBaseBookNavigationView` as `views.navigation` when creating the editor.

Maintainers can run `pnpm run check:examples:npm` here to install and verify the examples in a fresh temporary consumer, using only npm archives. This check does not build or link sibling source packages.

## Packages

- `sear-browser-adapters` implements browser timing and view geometry, native Fetch and XML/XPath, file download, user interaction, WebSocket transport, Canvas/SVG/WebGL rendering, pointer and keyboard input, text shaping, cursor, events, and scrolling.
- `sear-plugin-web-toolbar` provides Sheet controls, menus, dialogs, the formula bar, clipboard integration, and browser adapter defaults.
- `sear-plugin-web-doc-toolbar` provides Doc toolbar controls.
- `sear-plugin-web-sheet-tabbar` provides Workbook tabs and status controls.

The core repository owns state, commands, rendering contracts, and host-neutral calculations. Concrete Web adapters live under `src/web/` and use a `Web` prefix. Application hosts select and inject the adapters during editor creation.

Doc clipboard input uses the core `DocClipboardPlugin` and `DocClipboardView`. Hosts may register `createWebDocClipboardHtmlCodec()` to transfer supported text and paragraph formatting through standard HTML. The text-block HTML codec declines tables so the clipboard registry can use the supplied plain-text rows and tab-separated columns; it does not concatenate table cells. If no supported representation is available, paste preserves the current selection and content.

Doc text dragging uses `DocTextDragPlugin` for reversible move/copy transactions. `DocTextDragView` maps the native alternate modifier to a copy operation; ordinary text dragging requests a move. Both operations use the same command and observation contracts in visual and Headless editors.

## Editor-local controls

Register presentation features while constructing the editor. Each editor receives a separate instance of each shared service. `WebKeyboardRouter` checks the actual editor input, render surface and its accessible grid proxy before forwarding keys. Native text fields, selectors and buttons keep their keyboard behavior. A control forwards unhandled Escape to its own presentation only.

Sheet toolbar actions, menus, filters and dialogs register with shared presentation services. The Web adapters own native events, DOM nodes and timers. See [Sheet toolbar](packages/sear-plugin-web-toolbar/README.md), [Doc toolbar](packages/sear-plugin-web-doc-toolbar/README.md) and [Workbook tabs](packages/sear-plugin-web-sheet-tabbar/README.md) for setup.

## Contract boundary

| Core package | Browser implementation in `sear-browser-adapters` | Retained in core |
| --- | --- | --- |
| `sear-assembly-setup` | `WebBaseBookNavigationView` | `BaseBookNavigationView` and navigation layout |
| `sear-foundation-platform` | `WebPlatform`, browser Fetch, file download, XML parsing and XPath | `Platform`, service, file and XML contracts and unavailable fallbacks |
| `sear-foundation-user-interaction` | `WebUserInteractionService` | Interaction service contract |
| `sear-plugin-collab` | `WebSocketTransport` | Collaboration protocol and transport contract |
| `sear-render-context` | Canvas, SVG and WebGL contexts, hit canvas, off-screen canvas and WebGL helpers | Render context contract and nonvisual contexts |
| `sear-render-cursor` | `WebCursorEngine` | `PointerPlugin`, `DragPlugin`, `CursorPlugin` and portable cursor tokens |
| `sear-render-event-engine` | `WebEventRegistrar` | Event registration contract |
| `sear-render-input` | `WebKeyboardRouter`, `WebPointerCapture`, `WebTextInput` | `FocusPlugin`, `ShortcutPlugin`, `ClipboardPlugin` and nonvisual adapters |
| `sear-render-metrics` | `WebTextShaper` and browser text-shaping helpers | `TextShaper` contract and render-context-backed fallback |
| `sear-render-scroll` | `WebScroller`, `WebScrollGestureAdapter` | `ScrollPlugin`, logical scrolling, axis lock and rubber-band calculation |

The three `sear-plugin-web-*` packages above live entirely in this repository. `searsuite` owns the Node platform and Fetch adapters plus the headless Sheet/Workbook assembly.

## Development

Use Node.js 22 and pnpm 9.11:

```bash
pnpm --dir ../searsuite install
pnpm install
pnpm build
pnpm test
```

The [standalone npm examples](examples/npm/README.md) show how applications assemble these packages into browser hosts.

## Repository

Repository: [searsuite-browser](https://github.com/SearSuite/searsuite-browser).

## Community and releases

See [Contributing](CONTRIBUTING.md), the [Code of Conduct](CODE_OF_CONDUCT.md), [Support and maintainers](SUPPORT.md), the [Changelog](CHANGELOG.md), and [Versioning and compatibility](VERSIONING.md).
