# @searsuite/sear-plugin-web-doc-toolbar

Provides Web toolbar controls for standalone rich-document editing.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-doc-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-doc-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-doc-toolbar).

`SearWebDocTableMenu` is an optional contextual control shared by native Doc tables and embedded Sheet tables. Construct it with the assembled Doc editor, call `mount()` to attach it to the editor's Web surface, and call `destroy()` before destroying the editor. It reads the table action descriptors and visible selection bounds through Doc queries and executes the registered semantic commands. New registered table action contributions appear in the menu without renderer-specific UI changes.
