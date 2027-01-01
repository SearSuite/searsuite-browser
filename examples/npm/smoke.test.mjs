import {
  createEmptySheetDocumentState,
  deserializeSheetDocumentState,
  serializeSheetDocumentState,
} from "@searsuite/sear-assembly-sheet-state";
import assert from "node:assert/strict";
import test from "node:test";
import {
  createHeadlessEditor,
  createHeadlessWorkbookEditor,
} from "@searsuite/sear-assembly-headless";
import { ExportSheetStateCommand } from '@searsuite/sear-assembly-sheet-kernel';
import { deserializeWorkbookDocumentState, serializeWorkbookDocumentState } from '@searsuite/sear-assembly-workbook-kernel';
import {
  ActivateWorkbookSheetCommand,
  WorkbookFormulaPlugin,
} from "@searsuite/sear-assembly-workbook-kernel";
import { createWorkbookDocumentState } from "@searsuite/sear-domain-workbook";
import {
  GetFormulaCellStatusCommand,
  waitForFormulaIdle,
} from "@searsuite/sear-plugin-formula";

function createSheetState() {
  const state = createEmptySheetDocumentState(10, 10);
  state.sheetData.addItem(0, 0, { type: "number", value: 21 });
  state.sheetData.addItem(1, 0, { type: "formula", formula: "=A1*2" });
  return state;
}

async function readFormula(editor, row, col) {
  await waitForFormulaIdle(editor.commands);
  return editor.commands.run(GetFormulaCellStatusCommand, { row, col }).status
    .result;
}

test("published Sheet calculates a formula and can be destroyed twice", async () => {
  const editor = createHeadlessEditor({ sheetState: createSheetState() });
  try {
    assert.equal(await readFormula(editor, 1, 0), 42);
  } finally {
    editor.destroy();
    editor.destroy();
  }
});

test("durable Sheet JSON restores values, formula source and calculation", async () => {
  const editor = createHeadlessEditor({ sheetState: createSheetState() });
  let json;
  try {
    await waitForFormulaIdle(editor.commands);
    const snapshot = editor.commands.run(
      ExportSheetStateCommand,
      undefined
    ).sheetState;
    json = JSON.stringify(serializeSheetDocumentState(snapshot));
  } finally {
    editor.destroy();
  }
  const state = deserializeSheetDocumentState(JSON.parse(json));
  assert.equal(state.sheetData.getItem(0, 0).value, 21);
  assert.equal(state.sheetData.getItem(1, 0).formula, "=A1*2");
  const restored = createHeadlessEditor({ sheetState: state });
  try {
    assert.equal(await readFormula(restored, 1, 0), 42);
  } finally {
    restored.destroy();
  }
});

test("published Workbook preserves cross-Sheet formulas across switching and durable JSON", async () => {
  const first = createSheetState();
  const second = createEmptySheetDocumentState(10, 10);
  second.sheetData.addItem(0, 0, { type: "formula", formula: "=Sheet1!A1*3" });
  const workbook = createHeadlessWorkbookEditor({
    plugins: [WorkbookFormulaPlugin],
    documentState: createWorkbookDocumentState({
      id: "npm-workbook",
      sheets: [
        { id: "one", name: "Sheet1" },
        { id: "two", name: "Sheet2" },
      ],
      sheetStates: { one: first, two: second },
    }),
  });
  let json;
  try {
    workbook.commands.run(ActivateWorkbookSheetCommand, { sheetId: "two" });
    assert.equal(
      await readFormula(workbook.sheets.getActiveEditor(), 0, 0),
      63
    );
    workbook.commands.run(ActivateWorkbookSheetCommand, { sheetId: "one" });
    assert.equal(
      await readFormula(workbook.sheets.getActiveEditor(), 1, 0),
      42
    );
    json = JSON.stringify(
      serializeWorkbookDocumentState(workbook.document.getState())
    );
  } finally {
    workbook.destroy();
    workbook.destroy();
  }
  const restored = createHeadlessWorkbookEditor({
    plugins: [WorkbookFormulaPlugin],
    documentState: deserializeWorkbookDocumentState(JSON.parse(json)),
  });
  try {
    restored.commands.run(ActivateWorkbookSheetCommand, { sheetId: "two" });
    assert.equal(
      await readFormula(restored.sheets.getActiveEditor(), 0, 0),
      63
    );
  } finally {
    restored.destroy();
  }
});

test("published DI borrows the host platform and preserves lazy navigation", async () => {
  const { runnerImport } = await import("vite");
  const { Container } = await import("@searsuite/sear-foundation-di");
  const { WebNameBoxNavigationSymbol } = await import("@searsuite/sear-plugin-web-toolbar");
  const { module: { createBrowserAdapters } } = await runnerImport("./src/browser-host.ts");
  class Host {
    #tick = 0;
    now() { return ++this.#tick; }
    dispose() { assert.fail("the editor must not dispose the host"); }
  }
  const platform = new Host();
  for (const name of [
    "requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout",
    "setInterval", "clearInterval", "currentDateTime", "queueMicrotask", "warn",
    "createId", "toLowerCase", "addEventListener", "observeResize", "readViewOffset",
  ]) platform[name] = () => assert.fail(name);
  const adapters = createBrowserAdapters({ ownerDocument: {} }, platform);
  assert.equal(adapters.platformInstance, platform);
  const token = Symbol("borrowed platform");
  for (const prebound of [false, true]) {
    const container = new Container();
    let reads = 0;
    const navigation = {};
    if (prebound) container.registerFactory(WebNameBoxNavigationSymbol, () => {
      reads++;
      return navigation;
    });
    adapters.registerEnvironment(container);
    assert.equal(reads, 0);
    assert.equal(container.resolve(WebNameBoxNavigationSymbol), prebound ? navigation : undefined);
    assert.equal(reads, prebound ? 1 : 0);
    container.register(token, adapters.platform);
    assert.equal(container.resolve(token).now(), prebound ? 2 : 1);
    container.reset();
  }
});

test("published input bindings preserve host factories and borrow missing targets", async (t) => {
  const { runnerImport } = await import("vite");
  const { Container } = await import("@searsuite/sear-foundation-di");
  const { module: { createBrowserAdapters } } = await runnerImport("./src/browser-host.ts");
  for (let mask = 0; mask < 8; mask++) {
    await t.test(`prebound scroll, keyboard, pointer mask ${mask}`, () => {
      const container = new Container();
      const document = { dispose() { assert.fail("host owns the document"); } };
      const canvas = {
        get ownerDocument() {
          assert.notEqual(mask & 6, 6, "prebound event targets do not need a document");
          return document;
        },
        dispose() { assert.fail("host owns the canvas"); },
      };
      const adapters = createBrowserAdapters(canvas);
      const tokens = [
        adapters.scroller.ContainerSymbol,
        adapters.keyboardRouter.eventTargetSymbol,
        adapters.pointerCapture.eventTargetSymbol,
      ];
      const reads = [];
      const expected = tokens.map((token, index) => {
        if (!(mask & (1 << index))) return index === 0 ? canvas : document;
        const custom = { index };
        container.registerFactory(token, () => {
          reads.push(index);
          return custom;
        });
        return custom;
      });
      adapters.registerEnvironment(container);
      assert.deepEqual(reads, []);
      tokens.forEach((token, index) => assert.equal(container.resolve(token), expected[index]));
      assert.deepEqual(reads, [0, 1, 2].filter(index => mask & (1 << index)));
      container.reset();
    });
  }
});
