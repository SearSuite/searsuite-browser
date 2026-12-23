# @searsuite/sear-plugin-web-doc-toolbar

Provides Web toolbar controls for standalone rich-document editing.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-doc-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-doc-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-doc-toolbar).

`SearWebDocTableMenu` is an optional contextual control shared by native Doc tables and embedded Sheet tables. Construct it with the assembled Doc editor, call `mount()` to attach it to the editor's Web surface, and call `destroy()` before destroying the editor. It reads the table action descriptors and action anchor bounds through Doc queries and executes the registered semantic commands. Cell selections anchor the trigger within the selection; row and column selections anchor it inside the corresponding header. The contextual menu exposes the shared insertion and deletion commands, including batch operations, and displays destructive actions using the action descriptor. New registered table action contributions appear in the menu without renderer-specific UI changes.

Hosts can pass `{ tableBlockActions: true }` to `SearWebDocToolbar` and `SearWebDocTableMenu` to expose whole-table operations. The toolbar opens a keyboard-accessible row and column size picker and invokes the registered Doc insertion command on confirmation. The menu exposes the registered whole-table deletion action. Both controls use the same document commands regardless of the chosen table rendering implementation.

Add `SearWebDocBlockHandlePlugin` to `createDocEditor({ viewExtensions })` to show the left-hand block grip and open the node-contributed action menu. Add `DocBlockSortView` from `@searsuite/sear-assembly-setup` to the same list to enable drag sorting. The grip forwards pointer gestures through typed commands and dispatches the action selected from the block's registered menu. The editor owns the lifecycle of both extensions.
