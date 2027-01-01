import { NameBoxNavigationAdapter, parseAddress } from '../NameBoxNavigationAdapter';
export { parseAddress } from '../NameBoxNavigationAdapter';
import { SearFormulaBar } from '@searsuite/sear-assembly-plugin';
import { SearCoreSheet } from '@searsuite/sear-assembly-core';
import { SheetI18nStateObservation } from '@searsuite/sear-plugin-i18n';
import { SheetCommandBus, SheetQueryRegistry } from '@searsuite/sear-assembly-commands';
import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { Platform } from '@searsuite/sear-foundation-platform';
import { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import { columnIndexToLabel } from '@searsuite/sear-foundation-utils';
import {
  CancelCellEditCommand,
  CommitCellEditCommand,
  CycleFormulaReferenceCommand,
  FormulaInputAssistObservation,
  HandleDocumentInputCommand,
  HandleFormulaBarKeyCommand,
  SetFormulaBarDraftCommand,
  SheetFormulaBarObservation,
  StartFormulaBarEditCommand,
  type SheetFormulaBarState,
} from '@searsuite/sear-plugin-cell-editor';
import { EnsureSelectionVisibleCommand, SelectRangeCommand } from '@searsuite/sear-plugin-selection';
import { ReadSheetCellDataQuery } from '@searsuite/sear-domain-sheet';
import { SHEET_CLIPBOARD_MIME_TYPE, decodeSheetClipboardFormats, sheetClipboardDraftText } from '@searsuite/sear-plugin-clipboard';
import { TextInput } from '@searsuite/sear-render-input';
import { ToolbarControlFactory } from '../ToolbarControlFactory';
import type { WebToolbarControls } from './WebToolbarControlFactory';
import { ToolbarSurfaceFactory } from '../ToolbarSurfaceFactory';
import { resolveToolbarSurfaces, type WebControlEvents, type WebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import type { SheetAccessibleGridAdapter } from '../SheetAccessibleGridAdapter';
import { IFormulaRichResultProvider } from '@searsuite/sear-domain-formula-engine';

import { formulaBarMarkup, formulaBarStyles } from '../formulaBarLayout';

function cellLabel(row: number, column: number): string {
  return `${columnIndexToLabel(column)}${row + 1}`;
}

function rangeLabel(state: SheetFormulaBarState): string {
  if (!state.cell) return '';
  const range = state.range;
  if (!range || range.start.every((value, index) => value === range.end[index]))
    return cellLabel(state.cell[0], state.cell[1]);
  return `${cellLabel(range.start[0], range.start[1])}:${cellLabel(range.end[0], range.end[1])}`;
}

/** Compatibility aliases for workbook hosts. */
export const WebNameBoxNavigationSymbol = NameBoxNavigationAdapter.symbol;
export type WebNameBoxNavigation = NameBoxNavigationAdapter;

/** Web formula input surface backed by the Sheet editor's own edit session. */
@Injectable()
export class WebFormulaBar extends SearFormulaBar {
  readonly #platform: Platform;
  readonly #commands: SheetCommandBus;
  readonly #queries: SheetQueryRegistry;
  readonly #observations: ObservationRegistry;
  readonly #core: SearCoreSheet;
  readonly #sheetTextInput: TextInput;
  readonly #richResults: IFormulaRichResultProvider | undefined;
  readonly #nameBoxNavigation: WebNameBoxNavigation | undefined;

  /** DI token for the formula bar attached to a Sheet presentation. */
  public static readonly symbol = Symbol.for('WebFormulaBar');

  #events: WebControlEvents | null = null;
  readonly #surfaces: WebToolbarSurfaces;
  #root: HTMLElement | null = null;
  #style: HTMLStyleElement | null = null;
  #nameInput: HTMLInputElement | null = null;
  #textInput: HTMLTextAreaElement | null = null;
  #disposeObservation: (() => void) | null = null;
  #disposeLocale: (() => void) | undefined;
  #chinese = false;
  #disposeSurfaceResize: (() => void) | null = null;
  #ensureVisibleFrame: number | null = null;
  #state: SheetFormulaBarState | null = null;
  #composing = false;
  #expanded = false;
  #writing = false;
  #barOwnsFocus = false;
  #accessibleGrid: SheetAccessibleGridAdapter<Element> | null = null;

  /** Connects the formula bar to the Sheet edit session and optional rich results and cross-Sheet navigation. */
  public constructor(
    @Inject(Platform.symbol) platform: Platform,
    @Inject(SheetCommandBus.symbol) commands: SheetCommandBus,
    @Inject(SheetQueryRegistry.symbol) queries: SheetQueryRegistry,
    @Inject(ObservationRegistry.symbol) observations: ObservationRegistry,
    @Inject(SearCoreSheet.symbol) core: SearCoreSheet,
    @Inject(TextInput.symbol) sheetTextInput: TextInput,
    @Inject(IFormulaRichResultProvider.symbol) richResults?: IFormulaRichResultProvider,
    @Inject(WebNameBoxNavigationSymbol, { optional: true }) nameBoxNavigation?: WebNameBoxNavigation,
    @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
    @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls,
  ) {
    super();
    this.#platform = platform;
    this.#commands = commands;
    this.#queries = queries;
    this.#observations = observations;
    this.#core = core;
    this.#sheetTextInput = sheetTextInput;
    this.#richResults = richResults;
    this.#nameBoxNavigation = nameBoxNavigation;
    this.#surfaces = resolveToolbarSurfaces(surfaces, controls);
  }

  /** Replaces the previous mount with a name box and formula editor in the supplied HTML element. */
  public mount(target: unknown): void {
    this.unmount();
    if (!(target instanceof HTMLElement)) return;
    this.#events = this.#surfaces.createEvents(this.#platform);
    const style = document.createElement('style');
    style.setAttribute('data-sear-formula-bar', '');
    style.textContent = formulaBarStyles;
    document.head.appendChild(style);
    this.#style = style;

    target.innerHTML = formulaBarMarkup;
    const root = target.firstElementChild as HTMLDivElement;
    const name = root.querySelector('input')!;
    const input = root.querySelector('textarea')!;
    const cancel = root.querySelector<HTMLButtonElement>('[data-role="cancel"]')!;
    const confirm = root.querySelector<HTMLButtonElement>('[data-role="confirm"]')!;
    const functionButton = root.querySelector<HTMLButtonElement>('[data-role="function"]')!;
    const expand = root.querySelector<HTMLButtonElement>('[data-role="expand"]')!;
    this.#root = root;
    this.#nameInput = name;
    this.#textInput = input;

    function label(element: HTMLElement, text: string): void {
      element.title = text;
      element.setAttribute('aria-label', text);
    }
    const updateExpandLabel = () => {
      expand.setAttribute('aria-expanded', String(this.#expanded));
      if (this.#expanded) label(expand, this.#chinese ? '收起公式栏' : 'Collapse formula bar');
      else label(expand, this.#chinese ? '展开公式栏' : 'Expand formula bar');
    };
    updateExpandLabel();
    if (this.#observations.has(SheetI18nStateObservation)) {
      this.#disposeLocale = this.#observations.subscribe(SheetI18nStateObservation, ({ locale }) => {
        this.#chinese = locale.toLowerCase().startsWith('zh');
        label(name, this.#chinese ? '名称框' : 'Name box');
        label(cancel, this.#chinese ? '取消编辑' : 'Cancel edit');
        label(confirm, this.#chinese ? '确认输入' : 'Confirm input');
        label(functionButton, this.#chinese ? '插入公式' : 'Insert formula');
        input.setAttribute('aria-label', this.#chinese ? '公式栏' : 'Formula bar');
        input.placeholder = this.#chinese ? '输入值或公式' : 'Enter a value or formula';
        updateExpandLabel();
        if (this.#state) this.#renderAccessibleGrid(this.#state);
      });
    }

    this.#events.listen(name, 'keydown', (event) => this.#onNameKeyDown(event));
    this.#events.listen(name, 'blur', () => this.#restoreName());
    this.#events.listen(input, 'focus', () => this.#startEdit());
    this.#events.listen(input, 'input', () => this.#writeDraft());
    this.#events.listen(input, 'paste', (event) => {
      const clipboard = event.clipboardData;
      if (!clipboard?.types.includes(SHEET_CLIPBOARD_MIME_TYPE)) return;
      const payload = decodeSheetClipboardFormats({
        'text/plain': clipboard.getData('text/plain'),
        [SHEET_CLIPBOARD_MIME_TYPE]: clipboard.getData(SHEET_CLIPBOARD_MIME_TYPE),
      });
      if (!payload?.structured) return;
      event.preventDefault();
      input.setRangeText(sheetClipboardDraftText(payload), input.selectionStart, input.selectionEnd, 'end');
      this.#writeDraft();
    });
    this.#events.listen(input, 'select', () => this.#writeSelection());
    this.#events.listen(input, 'compositionstart', () => {
      this.#composing = true;
    });
    this.#events.listen(input, 'compositionend', () => {
      this.#composing = false;
      this.#writeDraft();
    });
    this.#events.listen(input, 'keydown', (event) => this.#onInputKeyDown(event));
    this.#events.listen(cancel, 'click', () => this.#finish(false));
    this.#events.listen(confirm, 'click', () => this.#finish(true));
    this.#events.listen(functionButton, 'click', () => this.#insertFormulaPrefix());
    this.#events.listen(expand, 'click', () => {
      this.#expanded = !this.#expanded;
      if (!this.#expanded && this.#ensureVisibleFrame !== null) {
        this.#platform.cancelAnimationFrame(this.#ensureVisibleFrame);
        this.#ensureVisibleFrame = null;
      }
      root.dataset['expanded'] = String(this.#expanded);
      updateExpandLabel();
      const draft = this.#state;
      input.focus({ preventScroll: true });
      if (draft?.editing) this.#restoreSelection(input, draft);
    });
    const surface = this.#core.renderEngine.renderContext.getRoot();
    if (surface instanceof Element) {
      this.#disposeSurfaceResize = this.#platform.observeResize(surface, () => this.#scheduleActiveCellVisibility());
      const gridId = this.#platform.createId('sear-grid');
      input.setAttribute('data-sear-grid-proxy', gridId);
      this.#accessibleGrid = this.#surfaces.createAccessibleGrid(gridId);
      this.#accessibleGrid.mount(surface);
      this.#events.listen(surface, 'mouseup', () => {
        if (this.#barOwnsFocus && this.#state?.editing) input.focus({ preventScroll: true });
        else if (!this.#state?.editing) this.#sheetTextInput.refocus();
      });
    }
    this.#disposeObservation = this.#observations.subscribe(SheetFormulaBarObservation, (state) => this.#render(state));
  }

  /** Removes the controls and accessible grid, unsubscribes from Sheet updates and cancels pending layout work. */
  public unmount(): void {
    if (this.#ensureVisibleFrame !== null) this.#platform.cancelAnimationFrame(this.#ensureVisibleFrame);
    this.#ensureVisibleFrame = null;
    this.#disposeLocale?.();
    this.#disposeLocale = undefined;
    this.#chinese = false;
    this.#disposeSurfaceResize?.();
    this.#disposeSurfaceResize = null;
    this.#disposeObservation?.();
    this.#disposeObservation = null;
    this.#events?.clear();
    this.#events = null;
    this.#accessibleGrid?.destroy();
    this.#accessibleGrid = null;
    this.#root?.remove();
    this.#style?.remove();
    this.#root = null;
    this.#style = null;
    this.#nameInput = null;
    this.#textInput = null;
    this.#state = null;
    this.#composing = false;
    this.#expanded = false;
    this.#barOwnsFocus = false;
  }

  /** Release the final mount when the editor's container is disposed. */
  public destroy(): void { this.unmount(); }

  #scheduleActiveCellVisibility(): void {
    if (!this.#expanded || this.#ensureVisibleFrame !== null || !this.#commands.has(EnsureSelectionVisibleCommand))
      return;
    this.#ensureVisibleFrame = this.#platform.requestAnimationFrame(() => {
      this.#ensureVisibleFrame = null;
      const cell = this.#state?.cell;
      if (!this.#expanded || !cell) return;
      const point: [number, number] = [cell[0], cell[1]];
      this.#commands.run(EnsureSelectionVisibleCommand, { anchor: point, focus: point });
    });
  }

  #renderAccessibleGrid(state: SheetFormulaBarState): void {
    this.#accessibleGrid?.render(
      state,
      this.#queries.has(ReadSheetCellDataQuery) ? this.#queries.run(ReadSheetCellDataQuery, void 0) : null,
      this.#richResults,
      this.#chinese
    );
  }

  #render(state: SheetFormulaBarState): void {
    this.#state = state;
    this.#renderAccessibleGrid(state);
    if (!this.#root || !this.#nameInput || !this.#textInput) return;
    this.#root.dataset['editing'] = String(state.editing);
    if (!state.editing) this.#barOwnsFocus = false;
    if (document.activeElement !== this.#nameInput) this.#nameInput.value = rangeLabel(state);
    if (this.#composing) return;
    if (this.#textInput.value !== state.text) this.#textInput.value = state.text;
    if (state.editing && document.activeElement === this.#textInput && !this.#writing) {
      this.#restoreSelection(this.#textInput, state);
    }
  }

  #restoreSelection(input: HTMLTextAreaElement, state: SheetFormulaBarState): void {
    const { selectionStart: anchor, selectionEnd: head } = state;
    input.setSelectionRange(Math.min(anchor, head), Math.max(anchor, head), anchor > head ? 'backward' : 'forward');
  }

  #startEdit(): void {
    this.#barOwnsFocus = true;
    if (!this.#state?.cell || this.#state.editing) return;
    const input = this.#textInput;
    const start = input?.selectionStart ?? 0;
    const end = input?.selectionEnd ?? start;
    this.#commands.run(StartFormulaBarEditCommand, void 0);
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(start, end);
    this.#writeSelection();
  }

  #writeDraft(): void {
    const input = this.#textInput;
    if (!input || this.#composing || this.#writing || !this.#state?.cell) return;
    const backward = input.selectionDirection === 'backward';
    const selectionStart = backward ? input.selectionEnd : input.selectionStart;
    const selectionEnd = backward ? input.selectionStart : input.selectionEnd;
    // A multiline insertion can emit several input events with the same final textarea state.
    if (
      this.#state.editing &&
      input.value === this.#state.text &&
      selectionStart === this.#state.selectionStart &&
      selectionEnd === this.#state.selectionEnd
    )
      return;
    this.#writing = true;
    try {
      this.#commands.run(SetFormulaBarDraftCommand, {
        text: input.value,
        selectionStart,
        selectionEnd,
      });
    } finally {
      this.#writing = false;
    }
  }

  #writeSelection(): void {
    if (this.#state?.editing) this.#writeDraft();
  }

  #onInputKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.#commands.run(HandleFormulaBarKeyCommand, { action: 'escape' });
      this.#focusAfterKey();
    } else if (this.#composing || event.isComposing) {
      return;
    } else if (
      (event.ctrlKey || event.metaKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase()) &&
      this.#observations.getSnapshot(SheetFormulaBarObservation).editing &&
      this.#commands.has(HandleDocumentInputCommand)
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.#commands.run(HandleDocumentInputCommand, {
        kind: 'keyDown',
        key: 'z',
        metaKey: true,
        shiftKey: event.shiftKey || event.key.toLowerCase() === 'y',
      });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.#commands.run(
        HandleFormulaBarKeyCommand,
        event.altKey
          ? { action: 'softEnter' }
          : { action: 'enter', shiftKey: event.shiftKey, primaryModifier: event.ctrlKey || event.metaKey }
      );
      this.#focusAfterKey();
    } else if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      this.#commands.run(HandleFormulaBarKeyCommand, { action: 'tab', shiftKey: event.shiftKey });
      this.#focusAfterKey();
    } else if (
      (event.key === 'Home' || event.key === 'End') &&
      !event.altKey &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      const input = this.#textInput;
      if (!input) return;
      const position = event.key === 'Home' ? 0 : input.value.length;
      input.setSelectionRange(position, position);
      this.#writeSelection();
    } else if (
      (event.key === 'ArrowUp' || event.key === 'ArrowDown') &&
      !event.altKey &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      if (!this.#observations.getSnapshot(FormulaInputAssistObservation).suggestions.length) return;
      event.preventDefault();
      this.#commands.run(HandleFormulaBarKeyCommand, {
        action: event.key === 'ArrowUp' ? 'suggestionUp' : 'suggestionDown',
      });
    } else if (
      (event.key === 'PageUp' || event.key === 'PageDown') &&
      !event.altKey &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      if (!this.#observations.getSnapshot(FormulaInputAssistObservation).suggestions.length) return;
      event.preventDefault();
      this.#commands.run(HandleFormulaBarKeyCommand, {
        action: event.key === 'PageUp' ? 'suggestionPageUp' : 'suggestionPageDown',
      });
    } else if (event.key === 'F4' && this.#state?.editing) {
      event.preventDefault();
      this.#commands.run(CycleFormulaReferenceCommand, void 0);
      this.#textInput?.focus({ preventScroll: true });
    }
  }

  #focusAfterKey(): void {
    if (this.#observations.getSnapshot(SheetFormulaBarObservation).editing) {
      this.#textInput?.focus({ preventScroll: true });
      return;
    }
    this.#barOwnsFocus = false;
    this.#surfaces.focusSheetSurface(this.#core.renderEngine.renderContext.getRoot());
  }

  #finish(commit: boolean): void {
    if (!this.#state?.editing) return;
    this.#commands.run(commit ? CommitCellEditCommand : CancelCellEditCommand, void 0);
    if (this.#observations.getSnapshot(SheetFormulaBarObservation).editing) {
      this.#textInput?.focus({ preventScroll: true });
      return;
    }
    this.#barOwnsFocus = false;
    this.#surfaces.focusSheetSurface(this.#core.renderEngine.renderContext.getRoot());
  }

  #insertFormulaPrefix(): void {
    const input = this.#textInput;
    if (!input || !this.#state?.cell) return;
    const numericValue = this.#state.numericValue;
    input.focus({ preventScroll: true });
    if (!input.value.startsWith('=')) {
      input.value = `=${numericValue ?? input.value}`;
      input.setSelectionRange(input.value.length, input.value.length);
      this.#writeDraft();
    }
  }

  #onNameKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.#restoreName();
      this.#nameInput?.blur();
      return;
    }
    if (event.key !== 'Enter' || !this.#nameInput) return;
    event.preventDefault();
    const text = this.#nameInput.value.trim();
    const separator = text.lastIndexOf('!');
    const qualifier = separator < 0 ? null : /^(?:'((?:[^']|'')+)'|([^'!]+))$/.exec(text.slice(0, separator));
    const name = qualifier?.[1]?.replace(/''/g, "'") ?? qualifier?.[2];
    const sheet = name === undefined ? undefined : this.#nameBoxNavigation?.findSheet(name);
    const shape = separator >= 0 ? sheet?.shape : this.#queries.has(ReadSheetCellDataQuery)
      ? this.#queries.run(ReadSheetCellDataQuery, void 0).shape : undefined;
    const selection = shape ? parseAddress(text.slice(separator + 1), shape) : null;
    const inBounds =
      selection &&
      shape &&
      [...selection.anchor, ...selection.focus].every(
        (coordinate, index) => coordinate >= 0 && coordinate < shape[index % 2]
      );
    if (!inBounds) {
      this.#restoreName();
      return;
    }
    if (this.#state?.editing) this.#commands.run(CommitCellEditCommand, void 0);
    if (this.#observations.getSnapshot(SheetFormulaBarObservation).editing) return;
    if (sheet) sheet.select(selection);
    else this.#commands.run(SelectRangeCommand, { ...selection, ensureVisible: true });
    if (this.#nameInput) this.#sheetTextInput.startListener();
  }

  #restoreName(): void {
    if (this.#nameInput && this.#state) this.#nameInput.value = rangeLabel(this.#state);
  }
}
