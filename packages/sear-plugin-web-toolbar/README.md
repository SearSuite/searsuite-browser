# @searsuite/sear-plugin-web-toolbar

Provides Web Sheet toolbar controls backed by commands and observations.

Register the Web toolbar in the Sheet DI scope before mounting its controls. Buttons and context menus invoke the same `ActionPlugin` entries for copy, cut and paste. `ClipboardPlugin` chooses the current editing scope and rechecks ownership on asynchronous completion. History buttons use `history.undo` and `history.redo` for the grid and the current document input command during an edit.

Filter headers use `PointerPlugin.registerInput` and the Sheet filter target. The toolbar only opens the column whose projected button won the primary-button hit test.

The context, freeze and border menus, sorting, filters, validation and highlighting dialogs use the editor's `OverlayPlugin`. Escape dismisses the active panel and returns focus to its trigger or the previously focused control. The context menu resolves its action labels through the presentation's `I18nPlugin`. Passive status messages expire independently, without taking keyboard focus or intercepting Escape.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-toolbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-toolbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-toolbar).
