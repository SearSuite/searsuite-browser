# @searsuite/sear-plugin-web-doc-toolbar

Provides Web toolbar controls for standalone rich-document editing.

## Register and mount

Create the toolbar binding before constructing the editor. Attach its plugin during presentation assembly so controls can use the same overlay and keyboard services as other Doc features.

```ts
import { createDocEditor } from '@searsuite/sear-assembly-setup';
import { createWebDocToolbarPlugin } from '@searsuite/sear-plugin-web-doc-toolbar';

const controls = createWebDocToolbarPlugin();
const editor = createDocEditor({
  ...options,
  presentationPlugins: [...(options.presentationPlugins ?? []), controls.plugin],
});
const toolbar = controls.createToolbar(editor, { tableBlockActions: true });
toolbar.mount(container);
```

One binding can serve multiple editors. Each owns one toolbar. Calling `createToolbar` again on the same editor destroys its previous mount. Call `toolbar.destroy()` to unmount it independently. `editor.destroy()` also releases the controls and their registrations.

## Table and block menus

Add `WebDocTableMenu` to `createDocEditor({ viewExtensions: [WebDocTableMenu] })` for native Doc tables and embedded Sheet tables. The editor mounts and disposes the control. The menu reads table action descriptors and anchor bounds through Doc queries and executes the selected command. It anchors cell actions inside the selection and row or column actions in the corresponding header. Registered actions appear in the menu without renderer-specific changes.

The `tableBlockActions` option enables the keyboard-accessible table size picker. Escape dismisses the active picker and restores its trigger. Confirmation invokes the registered Doc insertion command. The table menu exposes the registered whole-table deletion action.

Add `WebDocBlockHandlePlugin` to the same `viewExtensions` array to show the block grip and open the node's action menu. Add `DocBlockSortView` from `@searsuite/sear-assembly-setup` to enable drag sorting. The grip forwards pointer gestures through typed commands.

The block grip listens to surface hover through the injected `PointerPlugin`. Active drags suppress hover. Both controls schedule geometry updates through `RenderInvalidationPlugin` and release their frame registrations with their views. Native button capture and focus stay on the controls.

Both menus contribute labels to the editor's `I18nPlugin` and register with its `OverlayPlugin`. Escape closes the active panel and restores editor focus.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-doc-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-doc-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-doc-toolbar).
