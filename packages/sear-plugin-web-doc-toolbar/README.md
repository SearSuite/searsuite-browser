# @searsuite/sear-plugin-web-doc-toolbar

Provides Web toolbar controls for standalone rich-document editing.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-doc-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-doc-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-doc-toolbar).

`SearWebDocTableMenu` is an optional contextual control shared by native Doc tables and embedded Sheet tables. Construct it with the assembled Doc editor, call `mount()` to attach it to the editor's Web surface, and call `destroy()` before destroying the editor. It reads the table action descriptors and action anchor bounds through Doc queries and executes the registered semantic commands. Cell selections anchor the trigger within the selection; row and column selections anchor it inside the corresponding header. The contextual menu exposes the shared insertion and deletion commands, including batch operations, and displays destructive actions using the action descriptor. New registered table action contributions appear in the menu without renderer-specific UI changes.

Hosts can pass `{ tableBlockActions: true }` to `SearWebDocToolbar` and `SearWebDocTableMenu` to expose whole-table operations. The toolbar opens a keyboard-accessible row and column size picker and invokes the registered Doc insertion command on confirmation. The menu exposes the registered whole-table deletion action. Both controls use the same document commands regardless of the chosen table rendering implementation.

Mount `SearWebDocBlockMenu` alongside the toolbar and table menu to expose the node-contributed whole-block actions. The single hover grip selects a root block, opens the shared contextual menu on click, and previews insertion while dragging. The host dispatches the registered move command on release and cancels stale or abandoned previews. It uses the same menu panel implementation as table-specific controls and does not know concrete node types.
