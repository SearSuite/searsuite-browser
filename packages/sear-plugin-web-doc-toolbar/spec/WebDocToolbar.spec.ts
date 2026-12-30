import type { InlineStyleState } from '@searsuite/sear-domain-doc';
import { DocInlineStyleObservation, type DocEditor } from "@searsuite/sear-assembly-setup";
import {
  InsertDocTableCommand,
  DocHistoryStatusObservation,
  type DocHistoryStatus,
  RedoDocCommand,
  SetDocBoldCommand,
  SetDocLineSpacingCommand,
  SetDocParagraphSpacingAfterCommand,
  SetDocTextColorCommand,
  SetDocItalicCommand,
  SetDocUnderlineCommand,
  SetDocStrikethroughCommand,
  SetDocFontFamilyCommand,
  SetDocFontSizeCommand,
  ToggleDocBoldCommand,
  ToggleDocItalicCommand,
  ToggleDocUnderlineCommand,
  ToggleDocStrikethroughCommand,
  UndoDocCommand,
} from "@searsuite/sear-assembly-doc";
import { DocCommandBus } from "@searsuite/sear-assembly-commands";
import { ObservationRegistry } from "@searsuite/sear-foundation-subscription";
import { WebDocToolbar } from "../src";
import { createWebToolbarBindings } from "../../sear-plugin-web-toolbar/spec/createWebToolbarPresentation";

function createToolbar(editor: Pick<DocEditor, "commands" | "observations">, options?: { tableBlockActions?: boolean }) {
  return new WebDocToolbar(editor, createWebToolbarBindings().panel("doc.toolbar.tablePicker"), options);
}

describe("WebDocToolbar", () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.head.replaceChildren();
  });

  function createCommands(
    registered: readonly string[]
  ): jest.Mocked<DocCommandBus> {
    return {
      has: jest.fn((definition: { id: string } | string) =>
        registered.includes(
          typeof definition === "string" ? definition : definition.id
        )
      ),
      run: jest.fn(),
    } as unknown as jest.Mocked<DocCommandBus>;
  }

  function createEditor(
    commands: DocCommandBus,
    state: InlineStyleState = enabledInlineStyles()
  ): Pick<DocEditor, "commands" | "observations"> {
    return createObservableEditor(commands, state).editor;
  }

  function createObservableEditor(
    commands: DocCommandBus,
    initialState: InlineStyleState = enabledInlineStyles()
  ): {
    editor: Pick<DocEditor, "commands" | "observations">;
    publish(state: InlineStyleState): void;
  } {
    const observations = new ObservationRegistry();
    observations.register(DocHistoryStatusObservation, {
      getSnapshot: () => ({ canUndo: true, canRedo: true }),
      subscribe: () => () => {},
    });
    let state = initialState;
    const listeners = new Set<(nextState: InlineStyleState) => void>();
    observations.register(DocInlineStyleObservation, {
      getSnapshot: () => state,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    });
    return {
      editor: { commands, observations },
      publish(nextState) {
        state = nextState;
        listeners.forEach((listener) => listener(nextState));
      },
    };
  }

  function enabledInlineStyles(): InlineStyleState {
    const status = { enabled: true, active: false, value: null } as const;
    return {
      bold: status,
      italic: status,
      underline: status,
      strikethrough: status,
    };
  }

  it("DOC-019 disables empty history actions and follows committed history status", () => {
    const commands = createCommands([UndoDocCommand.id, RedoDocCommand.id]);
    const observations = new ObservationRegistry();
    let state: DocHistoryStatus = { canUndo: false, canRedo: false };
    const listeners = new Set<(state: DocHistoryStatus) => void>();
    observations.register(DocHistoryStatusObservation, {
      getSnapshot: () => state,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    });
    const target = document.createElement("div");
    const toolbar = createToolbar({ commands, observations });
    toolbar.mount(target);
    const undo = target.querySelector<HTMLButtonElement>(
      '[data-testid="doc-undo"]'
    )!;
    const redo = target.querySelector<HTMLButtonElement>(
      '[data-testid="doc-redo"]'
    )!;
    expect(undo.disabled).toBe(true);
    expect(redo.disabled).toBe(true);
    undo.click();
    redo.click();
    expect(commands.run).not.toHaveBeenCalled();
    state = { canUndo: true, canRedo: false };
    listeners.forEach((listener) => listener(state));
    expect(undo.disabled).toBe(false);
    expect(redo.disabled).toBe(true);
    undo.click();
    expect(commands.run).toHaveBeenCalledWith(UndoDocCommand, undefined);
    state = { canUndo: false, canRedo: true };
    listeners.forEach((listener) => listener(state));
    expect(undo.disabled).toBe(true);
    expect(redo.disabled).toBe(false);
    toolbar.destroy();
    expect(listeners.size).toBe(0);
  });

  it("renders the document toolbar and connects registered commands", () => {
    const commands = createCommands([
      UndoDocCommand.id,
      RedoDocCommand.id,
      InsertDocTableCommand.id,
    ]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(createEditor(commands));

    toolbar.mount(target);

    expect(target.querySelector('[data-role="doc-toolbar"]')).not.toBeNull();
    expect(
      Array.from(target.querySelectorAll("[data-testid]"), (control) =>
        control.getAttribute("data-testid")
      )
    ).toEqual(["doc-undo", "doc-redo"]);

    target.querySelector<HTMLElement>('[data-testid="doc-undo"]')?.click();
    expect(commands.run).toHaveBeenCalledWith(UndoDocCommand, undefined);

    toolbar.destroy();
    expect(target.querySelector('[data-role="doc-toolbar"]')).toBeNull();
    expect(document.querySelector("style[data-sear-doc-toolbar]")).toBeNull();
    expect(document.querySelector('[data-testid="doc-more-panel"]')).toBeNull();
  });

  it("omits command controls when the feature is not registered", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(createEditor(createCommands([])));

    toolbar.mount(target);

    for (const id of ["doc-menu", "doc-insert", "doc-undo", "doc-redo"]) {
      expect(target.querySelector(`[data-testid="${id}"]`)).toBeNull();
    }
  });

  it("previews table dimensions and submits a single insertion only after confirmation", () => {
    const commands = createCommands([InsertDocTableCommand.id]);
    const target = document.createElement("div");
    document.body.append(target);
    const toolbar = createToolbar(createEditor(commands), { tableBlockActions: true });
    toolbar.mount(target);
    const button = target.querySelector<HTMLButtonElement>('[data-testid="doc-insert-table"]')!;
    button.click();
    const picker = document.querySelector<HTMLElement>('.sear-doc-table-picker')!;
    expect(picker.hidden).toBe(false);
    const cell = picker.querySelector<HTMLButtonElement>('[aria-label="3 rows, 4 columns"]')!;
    cell.dispatchEvent(new Event("pointerenter"));
    expect(picker.querySelector("output")?.textContent).toBe("3 × 4");
    expect(picker.querySelectorAll('[data-highlighted="true"]')).toHaveLength(12);
    expect(commands.run).not.toHaveBeenCalled();
    cell.click();
    expect(commands.run).toHaveBeenCalledTimes(1);
    expect(commands.run).toHaveBeenCalledWith(InsertDocTableCommand, { rows: 3, columns: 4, selectInsertedTable: true });
    expect(picker.hidden).toBe(true);
    button.click();
    picker.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(picker.hidden).toBe(true);
    expect(commands.run).toHaveBeenCalledTimes(1);
    toolbar.destroy();
    expect(document.querySelector(".sear-doc-table-picker")).toBeNull();
  });

  it("DOC-029 retains the selected paragraph settings after command dispatch", () => {
    const commands = createCommands([
      SetDocLineSpacingCommand.id,
      SetDocParagraphSpacingAfterCommand.id,
    ]);
    const target = document.createElement("div");
    const toolbar = createToolbar(createEditor(commands));
    toolbar.mount(target);
    const line = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-line-spacing"]'
    )!;
    const after = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-spacing-after"]'
    )!;
    line.value = "2";
    line.dispatchEvent(new Event("change"));
    after.value = "24";
    after.dispatchEvent(new Event("change"));
    expect(line.value).toBe("2");
    expect(after.value).toBe("24");
    toolbar.destroy();
  });

  it("applies selected color, line spacing and paragraph spacing through editor commands", () => {
    const commands = createCommands([
      SetDocTextColorCommand.id,
      SetDocLineSpacingCommand.id,
      SetDocParagraphSpacingAfterCommand.id,
    ]);
    const target = document.createElement("div");
    const toolbar = createToolbar(
      createEditor(commands, {
        color: { enabled: true, active: false, value: null },
      })
    );
    toolbar.mount(target);
    function choose(id: string, value: string) {
      const control = target.querySelector<HTMLSelectElement>(
        `[data-testid="doc-${id}"]`
      )!;
      expect(control.disabled).toBe(false);
      control.value = value;
      control.dispatchEvent(new Event("change"));
    }
    choose("font-color", "#245bbc");
    choose("line-spacing", "1.5");
    choose("spacing-after", "0");
    choose("line-spacing", "");
    expect(commands.run.mock.calls).toEqual([
      [SetDocTextColorCommand, { color: "#245bbc" }],
      [
        SetDocLineSpacingCommand,
        { lineSpacing: { mode: "multiple", value: 1.5 } },
      ],
      [SetDocParagraphSpacingAfterCommand, { spacingAfter: 0 }],
      [SetDocLineSpacingCommand, { lineSpacing: null }],
    ]);
    toolbar.destroy();
  });

  it("wires the font-family select to SetDocFontFamilyCommand", () => {
    const commands = createCommands([SetDocFontFamilyCommand.id]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const binding = createObservableEditor(commands);
    const toolbar = createToolbar(binding.editor);

    toolbar.mount(target);

    const fontFamily = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-font-family"]'
    );
    expect(fontFamily?.disabled).toBe(true);
    binding.publish({
      ...enabledInlineStyles(),
      fontFamily: { enabled: true, active: false, value: null },
    });
    expect(fontFamily?.disabled).toBe(false);
    expect(
      Array.from(fontFamily!.options).map((option) => option.textContent)
    ).toEqual([
      "Font family",
      "Arial",
      "Calibri",
      "Courier New",
      "Georgia",
      "Helvetica",
      "Times New Roman",
      "Verdana",
    ]);

    fontFamily!.value = "Georgia";
    fontFamily!.dispatchEvent(new Event("change"));
    expect(commands.run).toHaveBeenCalledWith(SetDocFontFamilyCommand, {
      fontFamily: "Georgia",
    });

    fontFamily!.value = "";
    fontFamily!.dispatchEvent(new Event("change"));
    expect(commands.run).toHaveBeenCalledWith(SetDocFontFamilyCommand, {
      fontFamily: null,
    });

    toolbar.destroy();
  });

  it("updates the font-family select from the inline-style observation", () => {
    const binding = createObservableEditor(
      createCommands([SetDocFontFamilyCommand.id])
    );
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(binding.editor);

    toolbar.mount(target);

    const fontFamily = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-font-family"]'
    );
    expect(fontFamily?.disabled).toBe(true);
    binding.publish({
      ...enabledInlineStyles(),
      fontFamily: { enabled: true, active: false, value: "Georgia" },
    });
    expect(fontFamily?.disabled).toBe(false);
    expect(fontFamily?.value).toBe("Georgia");

    binding.publish({
      ...enabledInlineStyles(),
      fontFamily: { enabled: true, active: false, value: "Noto Sans" },
    });
    expect(fontFamily?.value).toBe("Noto Sans");
    expect(
      fontFamily?.querySelector('option[value="Noto Sans"]')?.textContent
    ).toBe("Noto Sans");

    binding.publish({
      ...enabledInlineStyles(),
      fontFamily: { enabled: true, active: false, value: null },
    });
    expect(fontFamily?.value).toBe("");
    expect(fontFamily?.querySelector('option[value="Noto Sans"]')).toBeNull();

    toolbar.destroy();
  });

  it("wires the font-size select to SetDocFontSizeCommand", () => {
    const commands = createCommands([SetDocFontSizeCommand.id]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const binding = createObservableEditor(commands);
    const toolbar = createToolbar(binding.editor);

    toolbar.mount(target);

    const fontSize = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-font-size"]'
    );
    expect(fontSize?.disabled).toBe(true);
    binding.publish({
      ...enabledInlineStyles(),
      fontSize: { enabled: true, active: false, value: null },
    });
    expect(fontSize?.disabled).toBe(false);
    expect(
      Array.from(fontSize!.options).map((option) => option.textContent)
    ).toEqual([
      "Font size",
      "8",
      "9",
      "10",
      "11",
      "12",
      "14",
      "16",
      "18",
      "20",
      "24",
      "28",
      "36",
      "48",
      "72",
    ]);

    fontSize!.value = "18";
    fontSize!.dispatchEvent(new Event("change"));
    expect(commands.run).toHaveBeenCalledWith(SetDocFontSizeCommand, {
      fontSize: 18,
    });

    fontSize!.value = "";
    fontSize!.dispatchEvent(new Event("change"));
    expect(commands.run).toHaveBeenCalledWith(SetDocFontSizeCommand, {
      fontSize: null,
    });

    toolbar.destroy();
  });

  it("updates the font-size select from the inline-style observation", () => {
    const binding = createObservableEditor(
      createCommands([SetDocFontSizeCommand.id])
    );
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(binding.editor);

    toolbar.mount(target);

    const fontSize = target.querySelector<HTMLSelectElement>(
      '[data-testid="doc-font-size"]'
    );
    expect(fontSize?.disabled).toBe(true);
    binding.publish({
      ...enabledInlineStyles(),
      fontSize: { enabled: true, active: false, value: 18 },
    });
    expect(fontSize?.disabled).toBe(false);
    expect(fontSize?.value).toBe("18");

    binding.publish({
      ...enabledInlineStyles(),
      fontSize: { enabled: true, active: false, value: 13 },
    });
    expect(fontSize?.value).toBe("13");
    binding.publish({
      ...enabledInlineStyles(),
      fontSize: { enabled: true, active: false, value: null },
    });
    expect(fontSize?.value).toBe("");

    toolbar.destroy();
  });

  it("wires the bold button to ToggleDocBoldCommand", () => {
    const commands = createCommands([ToggleDocBoldCommand.id]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(createEditor(commands));

    toolbar.mount(target);

    const bold = target.querySelector<HTMLButtonElement>(
      '[data-testid="doc-bold"]'
    );
    expect(bold?.disabled).toBe(false);
    bold?.click();
    expect(commands.run).toHaveBeenCalledWith(ToggleDocBoldCommand, void 0);
    toolbar.destroy();
  });

  it("updates inline style buttons from the editor style observation", () => {
    const binding = createObservableEditor(
      createCommands([
        ToggleDocBoldCommand.id,
        ToggleDocItalicCommand.id,
        ToggleDocUnderlineCommand.id,
        ToggleDocStrikethroughCommand.id,
      ]),
      {
        bold: { enabled: false, active: false, value: null },
        italic: { enabled: false, active: false, value: null },
        underline: { enabled: false, active: false, value: null },
        strikethrough: { enabled: false, active: false, value: null },
      }
    );
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(binding.editor);

    toolbar.mount(target);
    const bold = target.querySelector<HTMLButtonElement>(
      '[data-testid="doc-bold"]'
    );
    expect(bold?.disabled).toBe(true);
    const italic = document.querySelector<HTMLButtonElement>(
      '[data-testid="doc-italic"]'
    );
    expect(italic?.disabled).toBe(true);

    binding.publish({
      bold: { enabled: true, active: true, value: true },
      italic: { enabled: true, active: false, value: null },
      underline: { enabled: true, active: false, value: null },
      strikethrough: { enabled: true, active: false, value: null },
    });
    expect(bold?.disabled).toBe(false);
    expect(bold?.getAttribute("aria-pressed") === "true").toBe(true);
    expect(italic?.disabled).toBe(false);
    italic?.click();
    expect(binding.editor.commands.run).toHaveBeenCalledWith(
      ToggleDocItalicCommand,
      void 0
    );

    toolbar.destroy();
    binding.publish({
      bold: { enabled: false, active: false, value: null },
      italic: { enabled: false, active: false, value: null },
      underline: { enabled: false, active: false, value: null },
      strikethrough: { enabled: false, active: false, value: null },
    });
    expect(bold?.disabled).toBe(false);
  });

  it("falls back to SetDocBoldCommand when a toggle command is unavailable", () => {
    const commands = createCommands([SetDocBoldCommand.id]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(createEditor(commands));

    toolbar.mount(target);
    target
      .querySelector<HTMLButtonElement>('[data-testid="doc-bold"]')
      ?.click();
    expect(commands.run).toHaveBeenCalledWith(SetDocBoldCommand, {
      bold: true,
    });
    toolbar.destroy();
  });

  it.each([
    [
      "doc-italic",
      ToggleDocItalicCommand,
      SetDocItalicCommand,
      { italic: true },
    ],
    [
      "doc-underline",
      ToggleDocUnderlineCommand,
      SetDocUnderlineCommand,
      { underline: true },
    ],
    [
      "doc-strike",
      ToggleDocStrikethroughCommand,
      SetDocStrikethroughCommand,
      { strikethrough: true },
    ],
  ] as const)(
    "wires %s to its toggle command",
    (id, toggleCommand, _setCommand, _input) => {
      const commands = createCommands([toggleCommand.id]);
      const target = document.createElement("div");
      document.body.appendChild(target);
      const toolbar = createToolbar(createEditor(commands));

      toolbar.mount(target);
      const button = target.querySelector<HTMLButtonElement>(
        `[data-testid="${id}"]`
      );
      expect(button?.disabled).toBe(false);
      button?.click();
      expect(commands.run).toHaveBeenCalledWith(toggleCommand, void 0);
      toolbar.destroy();
    }
  );

  it.each([
    ["doc-italic", SetDocItalicCommand, { italic: true }],
    ["doc-underline", SetDocUnderlineCommand, { underline: true }],
    ["doc-strike", SetDocStrikethroughCommand, { strikethrough: true }],
  ] as const)("falls back to the %s set command", (id, setCommand, input) => {
    const commands = createCommands([setCommand.id]);
    const target = document.createElement("div");
    document.body.appendChild(target);
    const toolbar = createToolbar(createEditor(commands));

    toolbar.mount(target);
    target.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.click();
    expect(commands.run).toHaveBeenCalledWith(setCommand, input);
    toolbar.destroy();
  });
});
