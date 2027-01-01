import { EditDocListCommand, ListAction } from '@searsuite/sear-assembly-doc';
import { updateTextBlockChoice } from './DocTextBlockChoice';
import { isDocTableSelection, isDocTextSelection, type InlineStyleState } from '@searsuite/sear-domain-doc';
import { DocInlineStyleObservation, FocusDocCommand, type DocEditor } from "@searsuite/sear-assembly-setup";
import {
  DocTextBlockTypeObservation, SetDocTextBlockTypeCommand,
  DocParagraphStyleObservation,
  DocHistoryStatusObservation,
  DocSelectionObservation,
  InsertDocTableCommand,
  RedoDocCommand,
  SetDocBoldCommand,
  SetDocFontFamilyCommand,
  SetDocFontSizeCommand,
  SetDocItalicCommand,
  SetDocLineSpacingCommand,
  SetDocParagraphSpacingAfterCommand,
  SetDocStrikethroughCommand,
  SetDocTextColorCommand,
  SetDocUnderlineCommand,
  ToggleDocBoldCommand,
  ToggleDocItalicCommand,
  ToggleDocStrikethroughCommand,
  ToggleDocUnderlineCommand,
  UndoDocCommand,
} from "@searsuite/sear-assembly-doc";
import { DocToolbarAdapter } from '../DocToolbarAdapter';
import type { CreateDocTableSizePicker } from '../DocTableSizePickerAdapter';
import type { WebToolbarPanel } from "@searsuite/sear-plugin-web-toolbar";
import { docToolbarMarkup, docToolbarStyles } from "./DocToolbarLayout";
import { createWebDocPicker } from "./createWebDocControls";

type Host = Pick<DocEditor, "commands" | "observations">;

const toggles = [
  ["bold", "bold", ToggleDocBoldCommand, SetDocBoldCommand],
  ["italic", "italic", ToggleDocItalicCommand, SetDocItalicCommand],
  ["underline", "underline", ToggleDocUnderlineCommand, SetDocUnderlineCommand],
  [
    "strike",
    "strikethrough",
    ToggleDocStrikethroughCommand,
    SetDocStrikethroughCommand,
  ],
] as const;

/** Browser controls for commands installed in a standalone document editor. */
export class WebDocToolbar extends DocToolbarAdapter {
  public static readonly symbol = Symbol.for("WebDocToolbar");
  readonly #editor: Host;
  readonly #createPicker: CreateDocTableSizePicker<HTMLButtonElement, HTMLElement, KeyboardEvent>;
  readonly #picker: WebToolbarPanel;
  readonly #tableBlockActions: boolean;
  #root: HTMLElement | null = null;
  #style: HTMLStyleElement | null = null;
  readonly #unsubscribers: (() => void)[] = [];
  readonly #observers: ((state: InlineStyleState) => void)[] = [];

  /** Hosts can opt into the shared table block insertion controls. */
  public constructor(editor: Host, picker: WebToolbarPanel, options: { readonly tableBlockActions?: boolean } = {},
    createPicker: CreateDocTableSizePicker<HTMLButtonElement, HTMLElement, KeyboardEvent> = createWebDocPicker) {
    super();
    this.#createPicker = createPicker;
    this.#editor = editor;
    this.#picker = picker;
    this.#tableBlockActions = options.tableBlockActions ?? false;
  }

  public mount(target: unknown): void {
    this.destroy();
    const template = document.createElement("template");
    template.innerHTML = docToolbarMarkup;
    const root = document.importNode(template.content.firstElementChild!, true) as HTMLElement;
    const { commands } = this.#editor;

    function control<T extends HTMLElement>(
      id: string,
      available: boolean
    ): T | undefined {
      const element = root.querySelector<T>(`[data-testid="doc-${id}"]`)!;
      if (available) return element;
      (element.closest("label") ?? element).remove();
      return undefined;
    }
    const action = (id: string, available: boolean, run: () => void) => {
      const button = control<HTMLButtonElement>(id, available);
      button?.addEventListener("click", () => {
        run();
        if (this.#editor.commands.has(FocusDocCommand))
          this.#editor.commands.run(FocusDocCommand, undefined);
      });
      return button;
    };
    const choice = (
      id: string,
      available: boolean,
      run: (value: string) => void,
      key?: string
    ) => {
      const select = control<HTMLSelectElement>(id, available);
      if (!select) return;
      if (key) this.#observeChoice(select, key);
      else select.selectedIndex = -1;
      select.addEventListener("change", () => {
        run(select.value);
        if (this.#editor.commands.has(FocusDocCommand))
          this.#editor.commands.run(FocusDocCommand, undefined);
      });
      return select;
    };

    const undo = action("undo", commands.has(UndoDocCommand), () =>
      commands.run(UndoDocCommand, undefined)
    );
    const redo = action("redo", commands.has(RedoDocCommand), () =>
      commands.run(RedoDocCommand, undefined)
    );
    const insertTable = control<HTMLButtonElement>("insert-table",
      this.#tableBlockActions && commands.has(InsertDocTableCommand));
    if (insertTable) {
      const picker = this.#createPicker(insertTable, this.#picker, (size) => {
        commands.run(InsertDocTableCommand, size);
        if (commands.has(FocusDocCommand)) commands.run(FocusDocCommand, undefined);
      });
      this.#unsubscribers.push(() => picker.destroy());
      if (this.#editor.observations.has(DocSelectionObservation.id)) {
        this.#unsubscribers.push(this.#editor.observations.subscribe(DocSelectionObservation, (state) => {
          insertTable.disabled = state.selections.some((selection) => isDocTextSelection(selection) && !!selection.draft);
          if (insertTable.disabled) picker.close();
        }));
      }
    }
    if (undo) undo.disabled = true;
    if (redo) redo.disabled = true;
    if (this.#editor.observations.has(DocHistoryStatusObservation.id)) {
      this.#unsubscribers.push(
        this.#editor.observations.subscribe(
          DocHistoryStatusObservation,
          (status) => {
            if (undo) undo.disabled = !status.canUndo;
            if (redo) redo.disabled = !status.canRedo;
          }
        )
      );
    }
    const bullet = action("bullet-list", commands.has(EditDocListCommand), () => commands.run(EditDocListCommand, ListAction.Bullet));
    const ordered = action("ordered-list", commands.has(EditDocListCommand), () => commands.run(EditDocListCommand, ListAction.Ordered));
    if ((bullet || ordered) && this.#editor.observations.has(DocSelectionObservation.id)) {
      this.#unsubscribers.push(this.#editor.observations.subscribe(DocSelectionObservation, ({ selections }) => {
        const inTable = selections.some(item => isDocTableSelection(item) || (isDocTextSelection(item) && !!item.draft));
        if (bullet) bullet.disabled = inTable;
        if (ordered) ordered.disabled = inTable;
      }));
    }
    const block = choice(
      "text-block",
      commands.has(SetDocTextBlockTypeCommand) && this.#editor.observations.has(DocTextBlockTypeObservation.id),
      (id) => commands.run(SetDocTextBlockTypeCommand, { id })
    );
    if (block) {
      this.#unsubscribers.push(this.#editor.observations.subscribe(
        DocTextBlockTypeObservation, (state) => updateTextBlockChoice(block, state)
      ));
    }
    choice(
      "font-family",
      commands.has(SetDocFontFamilyCommand),
      (value) =>
        commands.run(SetDocFontFamilyCommand, { fontFamily: value || null }),
      "fontFamily"
    );
    choice(
      "font-size",
      commands.has(SetDocFontSizeCommand),
      (value) =>
        commands.run(SetDocFontSizeCommand, {
          fontSize: value ? Number(value) : null,
        }),
      "fontSize"
    );
    for (const [id, key, toggle, set] of toggles) {
      const button = control<HTMLButtonElement>(
        id,
        commands.has(toggle) || commands.has(set)
      );
      if (!button) continue;
      button.addEventListener("click", () => {
        if (commands.has(toggle)) commands.run(toggle, undefined);
        else {
          const enabled = button.getAttribute("aria-pressed") !== "true";
          switch (key) {
            case "bold":
              commands.run(SetDocBoldCommand, { bold: enabled });
              break;
            case "italic":
              commands.run(SetDocItalicCommand, { italic: enabled });
              break;
            case "underline":
              commands.run(SetDocUnderlineCommand, { underline: enabled });
              break;
            case "strikethrough":
              commands.run(SetDocStrikethroughCommand, {
                strikethrough: enabled,
              });
              break;
          }
        }
        if (this.#editor.commands.has(FocusDocCommand))
          this.#editor.commands.run(FocusDocCommand, undefined);
      });
      this.#observers.push((state) => {
        button.disabled = !state[key]?.enabled;
        button.setAttribute(
          "aria-pressed",
          String(state[key]?.active ?? false)
        );
      });
    }
    choice(
      "font-color",
      commands.has(SetDocTextColorCommand),
      (value) => commands.run(SetDocTextColorCommand, { color: value || null }),
      "color"
    );
    const lineSpacing = choice(
      "line-spacing",
      commands.has(SetDocLineSpacingCommand),
      (value) =>
        commands.run(SetDocLineSpacingCommand, {
          lineSpacing: value
            ? { mode: "multiple", value: Number(value) }
            : null,
        })
    );
    const spacingAfter = choice(
      "spacing-after",
      commands.has(SetDocParagraphSpacingAfterCommand),
      (value) =>
        commands.run(SetDocParagraphSpacingAfterCommand, {
          spacingAfter: value ? Number(value) : null,
        })
    );
    if (this.#editor.observations.has(DocParagraphStyleObservation.id)) {
      this.#unsubscribers.push(
        this.#editor.observations.subscribe(
          DocParagraphStyleObservation,
          (state) => {
            const line = state.lineSpacing;
            const lineValue = line
              ? line.mode === "multiple"
                ? String(line.value)
                : `${line.mode}:${line.value ?? ""}`
              : "";
            updateParagraphChoice(
              lineSpacing,
              lineValue,
              line?.mode === "auto"
                ? "Auto"
                : `${line?.mode} ${line?.value} px`,
              state.lineSpacingMixed,
              state.enabled
            );
            updateParagraphChoice(
              spacingAfter,
              state.spacingAfter === null ? "" : String(state.spacingAfter),
              `${state.spacingAfter} px`,
              state.spacingAfterMixed,
              state.enabled
            );
          }
        )
      );
    }
    root
      .querySelectorAll('[role="group"]:empty')
      .forEach((group) => group.remove());
    this.#root = root;
    this.#style = document.createElement("style");
    this.#style.dataset["searDocToolbar"] = "";
    this.#style.textContent = docToolbarStyles;
    document.head.append(this.#style);
    (target as HTMLElement).append(root);
    if (
      this.#observers.length &&
      this.#editor.observations.has(DocInlineStyleObservation.id)
    ) {
      this.#unsubscribers.push(
        this.#editor.observations.subscribe(
          DocInlineStyleObservation,
          (state) => {
            for (const update of this.#observers) update(state);
          }
        )
      );
    }
  }

  #observeChoice(select: HTMLSelectElement, key: string): void {
    let extra: HTMLOptionElement | undefined;
    this.#observers.push((state) => {
      const status = state[key];
      select.disabled = !status?.enabled;
      const value = String(status?.value ?? "");
      extra?.remove();
      extra = undefined;
      if (
        value &&
        !Array.from(select.options).some((option) => option.value === value)
      ) {
        extra = new Option(value, value);
        select.add(extra);
      }
      select.value = value;
      if (key === "color") select.parentElement!.style.color = value;
    });
  }

  public destroy(): void {
    for (const unsubscribe of this.#unsubscribers.splice(0)) unsubscribe();
    this.#observers.length = 0;
    this.#root?.remove();
    this.#style?.remove();
    this.#root = this.#style = null;
  }
}

function updateParagraphChoice(
  select: HTMLSelectElement | undefined,
  value: string,
  label: string,
  mixed: boolean,
  enabled: boolean
): void {
  if (!select) return;
  select.disabled = !enabled;
  select.querySelector("[data-paragraph-override]")?.remove();
  if (
    value &&
    !Array.from(select.options).some((option) => option.value === value)
  ) {
    const option = new Option(label, value);
    option.dataset["paragraphOverride"] = "";
    option.disabled = true;
    select.add(option);
  }
  select.value = value;
  if (mixed) select.selectedIndex = -1;
}
