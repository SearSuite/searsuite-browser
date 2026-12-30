# @searsuite/sear-plugin-web-doc-toolbar

Provides Web toolbar controls for standalone rich-document editing.

## Table and block menus

Add `WebDocTableMenu` to `createDocEditor({ viewExtensions: [WebDocTableMenu] })` for native Doc tables and embedded Sheet tables. The editor mounts and disposes the control. The menu reads table action descriptors and anchor bounds through Doc queries and executes the selected command. It anchors cell actions inside the selection and row or column actions in the corresponding header. Registered actions appear in the menu without renderer-specific changes.

Pass `{ tableBlockActions: true }` to `WebDocToolbar` to enable its keyboard-accessible table size picker. Confirmation invokes the registered Doc insertion command. The table menu exposes the registered whole-table deletion action.

Add `WebDocBlockHandlePlugin` to the same `viewExtensions` array to show the block grip and open the node's action menu. Add `DocBlockSortView` from `@searsuite/sear-assembly-setup` to enable drag sorting. The grip forwards pointer gestures through typed commands.

Both menus contribute labels to the editor's `I18nPlugin` and register with its `OverlayPlugin`. Escape closes the active panel and restores editor focus.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-doc-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-doc-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-doc-toolbar).
