# @searsuite/sear-plugin-web-sheet-tabbar

Provides Web workbook tabs and Sheet structure controls. Pass an optional host-owned element to `new WebSheetTabBar(actions)` to display controls between Add Sheet and the sheet tabs.

Pass the bottom bar’s shortcut plugin to the Workbook factory so each active Sheet owns its shortcut registration, tab menus and status messages. Menu dismissal and focus restoration use that Sheet’s presentation.

```ts
const bottomBar = new WebBottomBar(platform);
const workbook = createWorkbookEditor({
  ...options,
  presentationPlugins: [...(options.presentationPlugins ?? []), bottomBar.createShortcutPlugin()],
});
bottomBar.mount(container, { workbook: { editor: workbook, createSheetState } });
```

With grid focus, Alt+Left/Right or Ctrl+PageUp/PageDown switches visible Sheets and Shift+F11 adds a Sheet. Native controls and cell editing retain their keyboard input. Call `bottomBar.destroy()` and `workbook.destroy()` when the host unmounts.

[API reference](https://searsuite.com/docs/ref/#sear-plugin-web-sheet-tabbar)

## Repository

Repository: [searsuite-browser/packages/sear-plugin-web-sheet-tabbar](https://github.com/SearSuite/searsuite-browser/tree/main/packages/sear-plugin-web-sheet-tabbar).

For a workbook that installs the bar's shortcut plugin on every Sheet, use `createWebBottomBar('active-sheet')`. Feedback, new sheet IDs and delayed status updates use the mounted Sheet's injected platform. An outstanding timer is cancelled on the platform that scheduled it. Standalone controls can still receive a platform instance directly.
