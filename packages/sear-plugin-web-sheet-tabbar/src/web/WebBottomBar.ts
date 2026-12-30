import { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { OverlayPlugin } from '@searsuite/sear-render';
import { Scroller } from '@searsuite/sear-render-scroll';
import { focusWebSheetSurface, WebStatusNotice, WebToolbarBindings, type WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
import { PluginKey, PresentationPlugin, type PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';
import { FocusPlugin, ShortcutPlugin, type ShortcutEvent } from '@searsuite/sear-render-input';
import { Injectable, Inject } from '@searsuite/sear-foundation-di';
import { Platform } from '@searsuite/sear-foundation-platform';
import { WorkbookActiveSheetEditorObservation, type WorkbookEditor } from '@searsuite/sear-assembly-workbook-kernel';
import {
  AddWorkbookSheetCommand,
  ActivateWorkbookSheetCommand,
  RemoveWorkbookSheetCommand,
  MoveWorkbookSheetRelativeCommand, HandleWorkbookTabDragCommand,
  RenameWorkbookSheetCommand,
} from '@searsuite/sear-assembly-workbook-kernel';
import { WorkbookSheetListObservation } from '@searsuite/sear-assembly-workbook-kernel';
import { type SheetDocumentState } from '@searsuite/sear-assembly-sheet-state';
import { WorkbookError, WorkbookErrorCode } from '@searsuite/sear-domain-workbook';
import { CommandExecutionPhase } from '@searsuite/sear-foundation-common';
import { GetSelection, SelectRangeCommand } from '@searsuite/sear-plugin-selection';
import { IsCellEditingQuery } from '@searsuite/sear-plugin-cell-editor';
import { ReadSheetFocusHighlightQuery, SetSheetFocusHighlightCommand, ReadSheetZoomQuery, SetSheetZoomCommand, SheetZoomObservation } from '@searsuite/sear-render';
import { ReadSheetCellDataQuery } from '@searsuite/sear-domain-sheet';
import { SHEET_BOTTOM_BAR_CSS } from './SheetBottomBarCSS';
import { SheetBottomBarAdapter } from '../SheetBottomBarAdapter';
import { SheetStatusBarAdapter } from '../SheetStatusBarAdapter';
import type { SheetStatusBarModel, SheetTabBarModel } from '../SheetBottomBarModels';
import { SheetTabBarAdapter } from '../SheetTabBarAdapter';
import { WebSheetStatusBar } from './WebSheetStatusBar';
import { WebSheetTabBar } from './WebSheetTabBar';

const SELECTION_STATUS_DELAY_MS = 80;

/** Input passed when the bottom bar needs a new sheet payload. */
export interface WebBottomBarCreateSheetStateInput {
  /** Stable sheet id generated for the workbook command. */
  readonly sheetId: string;
  /** User-facing sheet name generated for the workbook command. */
  readonly name: string;
  /** Destination index in WorkbookDocumentState.sheets. */
  readonly index: number;
}

/** Workbook binding used by WebBottomBar. */
export interface WebBottomBarWorkbookBinding {
  /** Workbook editor whose command bus owns sheet-list actions. */
  readonly editor: WorkbookEditor;
  /** Creates the initial SheetDocumentState for a newly added sheet. */
  readonly createSheetState?: (input: WebBottomBarCreateSheetStateInput) => SheetDocumentState;
}

/** Mount options for the browser bottom bar. */
export interface WebBottomBarMountOptions {
  /** Optional workbook binding. Without it, the bottom bar renders the static replica. */
  readonly workbook?: WebBottomBarWorkbookBinding;
  /** Status text shown at the right edge. */
  readonly statusText?: string;
  /** Zoom label shown in the bottom bar. */
  readonly zoomText?: string;
  /** Optional tabs adapter. Hosts may provide a custom implementation. */
  readonly tabBar?: SheetTabBarAdapter<HTMLElement>;
  /** Optional status adapter. Hosts may provide a custom implementation. */
  readonly statusBar?: SheetStatusBarAdapter<HTMLElement>;
}

/** Browser DOM implementation of the bottom sheet tab/status bar. */
@Injectable()
export class WebBottomBar extends SheetBottomBarAdapter<HTMLElement, WebBottomBarMountOptions> {
  readonly #platform: Platform;

  /** DI token for resolving the browser bottom bar adapter. */
  public static readonly symbol = Symbol.for('WebBottomBar');

  readonly #standaloneNotice: WebStatusNotice;
  #sheet: {
    menu: WebToolbarPanel;
    notice: ReturnType<WebToolbarBindings['notice']>;
    surface: unknown;
  } | undefined;
  #container: HTMLElement | null = null;
  #root: HTMLElement | null = null;
  #styleElement: HTMLStyleElement | null = null;
  #cssInjected = false;
  #options: WebBottomBarMountOptions = {};
  #tabBar: SheetTabBarAdapter<HTMLElement> = new WebSheetTabBar();
  #statusBar: SheetStatusBarAdapter<HTMLElement> = new WebSheetStatusBar();
  #unsubscribeWorkbookState: (() => void) | null = null;
  #unsubscribeActiveSheet: (() => void) | null = null;
  #unsubscribeZoom: (() => void) | null = null;
  #unsubscribeSheetCommands: (() => void) | null = null;
  #selectionStatusTimeout: number | null = null;

  /** Constructs a bottom bar adapter bound to one platform. */
  constructor(@Inject(Platform.symbol) platform: Platform) {
    super();
    this.#platform = platform;
    this.#standaloneNotice = new WebStatusNotice(platform, 'sear-sheet-bottom-bar__toast');
  }

  /** Include this feature in the Workbook's presentationPlugins before the first Sheet is mounted. */
  public createShortcutPlugin(): NonNullable<PresentationPluginOptions['presentationPlugins']>[number] {
    const bind = (bindings: WebToolbarBindings, surface: unknown) => {
      const sheet = {
        surface,
        menu: bindings.panel('workbook.tabs.menu'),
        notice: bindings.notice('workbook.tabs.notice', this.#platform, 'sear-sheet-bottom-bar__toast'),
      };
      const release = bindings.shortcut('workbook.tabs', 100)((event) =>
        this.#sheet === sheet && this.#handleShortcut(event));
      this.#sheet = sheet;
      if (this.#tabBar instanceof WebSheetTabBar) this.#tabBar.bindMenu(sheet.menu);
      return () => {
        if (this.#sheet === sheet) {
          this.#sheet = undefined;
          if (this.#tabBar instanceof WebSheetTabBar) this.#tabBar.bindMenu(undefined);
        }
        release();
        bindings.dispose();
      };
    };
    @Injectable()
    class WebWorkbookShortcutPlugin extends PresentationPlugin {
      public static readonly symbol = Symbol.for('WebWorkbookShortcutPlugin');
      readonly #bindings: WebToolbarBindings;
      readonly #surface: unknown;

      public constructor(
        @Inject(PresentationCommandBus.symbol) commands: PresentationCommandBus,
        @Inject(OverlayPlugin.symbol) overlays: OverlayPlugin,
        @Inject(ShortcutPlugin.symbol) shortcuts: ShortcutPlugin,
        @Inject(FocusPlugin.symbol) focus: FocusPlugin,
        @Inject(Scroller.ContainerSymbol, { optional: true }) surface?: unknown,
      ) {
        super(new PluginKey('WebWorkbookShortcutPlugin'));
        this.#bindings = new WebToolbarBindings(commands, overlays, shortcuts, focus);
        this.#surface = surface;
      }

      protected onInitialize(): () => void {
        return bind(this.#bindings, this.#surface);
      }
    }
    return WebWorkbookShortcutPlugin;
  }

  public mount(target: HTMLElement, options: WebBottomBarMountOptions = {}): void {
    const focusedSheetId = this.#getFocusedSheetId();
    this.#tabBar.destroy();
    this.#statusBar.destroy();
    this.#container = target as HTMLElement;
    this.#options = options;
    this.#tabBar = options.tabBar ?? new WebSheetTabBar();
    if (this.#tabBar instanceof WebSheetTabBar) this.#tabBar.bindMenu(this.#sheet?.menu);
    this.#statusBar = options.statusBar ?? new WebSheetStatusBar();
    this.#injectCSS();
    this.#bindWorkbookObservations();
    if (!options.workbook) this.#render();
    this.#focusSheetTab(focusedSheetId);
  }

  public destroy(): void {
    this.#standaloneNotice.close();
    this.#sheet?.notice.close();
    this.#unbindWorkbookObservations();
    this.#tabBar.destroy();
    this.#statusBar.destroy();
    if (this.#root?.parentNode) {
      this.#root.parentNode.removeChild(this.#root);
    }
    if (this.#styleElement?.parentNode) {
      this.#styleElement.parentNode.removeChild(this.#styleElement);
    }
    this.#root = null;
    this.#container = null;
    this.#styleElement = null;
    this.#cssInjected = false;
    this.#options = {};
    this.#tabBar = new WebSheetTabBar();
    this.#statusBar = new WebSheetStatusBar();
  }

  #render(): void {
    if (!this.#container) return;
    this.#cancelSelectionStatusUpdate();
    const focusedSheetId = this.#getFocusedSheetId();
    this.#tabBar.destroy();
    this.#statusBar.destroy();
    if (this.#root?.parentNode) {
      this.#root.parentNode.removeChild(this.#root);
    }

    const root = document.createElement('div');
    root.className = 'sear-sheet-bottom-bar';
    this.#container.appendChild(root);
    this.#root = root;

    this.#tabBar.mount(root, this.#createTabBarModel());
    this.#statusBar.mount(root, this.#createStatusBarModel());
    this.#focusSheetTab(focusedSheetId);
  }

  #getFocusedSheetId(): string | undefined {
    if (!this.#container || !this.#root) return undefined;
    const focused = this.#container.ownerDocument.activeElement;
    return focused && this.#root.contains(focused) ? (focused as HTMLElement).dataset['sheetId'] : undefined;
  }

  #focusSheetTab(sheetId: string | undefined): void {
    if (!sheetId || !this.#root) return;
    Array.from(this.#root.querySelectorAll<HTMLButtonElement>('[data-sheet-id]'))
      .find((tab) => tab.dataset['sheetId'] === sheetId)
      ?.focus();
  }

  /** Observes workbook state directly so every state producer keeps the tabs in sync. */
  #bindWorkbookObservations(): void {
    this.#unbindWorkbookObservations();
    const workbook = this.#options.workbook?.editor;
    if (!workbook) return;
    this.#unsubscribeWorkbookState = workbook.observations.subscribe(WorkbookSheetListObservation, () =>
      this.#render()
    );
    this.#unsubscribeActiveSheet = workbook.observations.subscribe(WorkbookActiveSheetEditorObservation, () => {
      this.#bindZoomObservation();
      this.#bindSheetStatusUpdates();
      this.#render();
    });
    this.#bindZoomObservation();
    this.#bindSheetStatusUpdates();
  }

  #bindSheetStatusUpdates(): void {
    this.#unsubscribeSheetCommands?.();
    this.#unsubscribeSheetCommands = null;
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor) return;
    this.#unsubscribeSheetCommands = editor.commands.subscribe((event) => {
      if (event.phase !== CommandExecutionPhase.Completed) return;
      if (event.id === SetSheetFocusHighlightCommand.id) {
        const button = this.#root?.querySelector('.sear-sheet-bottom-bar__grid');
        button?.setAttribute('aria-pressed', String(editor.queries.run(ReadSheetFocusHighlightQuery, undefined)));
        return;
      }
      if (this.#options.statusText !== undefined || !(event.result?.execution.operationCount)) return;
      this.#cancelSelectionStatusUpdate();
      this.#selectionStatusTimeout = this.#platform.setTimeout(() => {
        this.#selectionStatusTimeout = null;
        const status = this.#root?.querySelector('.sear-sheet-bottom-bar__status');
        if (status) status.textContent = this.#getSelectionStatusText();
      }, SELECTION_STATUS_DELAY_MS);
    });
  }

  #cancelSelectionStatusUpdate(): void {
    if (this.#selectionStatusTimeout === null) return;
    this.#platform.clearTimeout(this.#selectionStatusTimeout);
    this.#selectionStatusTimeout = null;
  }

  #bindZoomObservation(): void {
    this.#unsubscribeZoom?.();
    this.#unsubscribeZoom = null;
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor?.queries.has(ReadSheetZoomQuery)) return;
    this.#unsubscribeZoom = editor.observations.subscribe(SheetZoomObservation, (scale) => {
      const label = this.#root?.querySelector('.sear-sheet-bottom-bar__zoom-value');
      if (label) label.textContent = `${Math.round(scale * 100)}%`;
    });
  }

  #unbindWorkbookObservations(): void {
    this.#cancelSelectionStatusUpdate();
    this.#unsubscribeSheetCommands?.();
    this.#unsubscribeSheetCommands = null;
    this.#unsubscribeZoom?.();
    this.#unsubscribeZoom = null;
    this.#unsubscribeWorkbookState?.();
    this.#unsubscribeWorkbookState = null;
    this.#unsubscribeActiveSheet?.();
    this.#unsubscribeActiveSheet = null;
  }

  #handleShortcut(event: ShortcutEvent): boolean {
    const binding = this.#options.workbook;
    if (!binding || event.metaKey) return false;
    const add = event.key === 'F11' && event.shiftKey && !event.altKey && !event.ctrlKey;
    const direction =
      event.altKey && !event.ctrlKey
        ? event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
        : event.ctrlKey && !event.altKey
        ? event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : 0
        : 0;
    if (!add && (event.shiftKey || !direction)) return false;

    const workbook = binding.editor;
    const activeEditor = workbook.sheets.getActiveEditor();
    if (activeEditor.queries.has(IsCellEditingQuery) && activeEditor.queries.run(IsCellEditingQuery, undefined))
      return false;
    if (add) {
      this.#addWorkbookSheet(binding);
      return true;
    }
    const sheets = workbook.observations.getSnapshot(WorkbookSheetListObservation).filter((sheet) => !sheet.hidden);
    const index = sheets.findIndex((sheet) => sheet.id === workbook.sheets.getActiveId());
    const next = index < 0 ? undefined : sheets[index + direction];
    if (next) {
      this.#activateWorkbookSheet(workbook, next.id);
      focusWebSheetSurface(this.#sheet?.surface);
    }
    return true;
  }

  #createTabBarModel(): SheetTabBarModel {
    const binding = this.#options.workbook;
    if (!binding) {
      return {
        sheets: [{ id: 'sheet-1', name: 'Sheet1', active: true }],
        onAddSheetClick: () => this.#showToast('Not implemented yet'),
        onActivateSheetClick: () => this.#showToast('Not implemented yet'),
      };
    }

    const workbook = binding.editor;
    const sheets = workbook.observations.getSnapshot(WorkbookSheetListObservation);
    return {
      sheets: sheets
        .filter((sheet) => sheet.hidden !== true)
        .map((sheet) => ({
          id: sheet.id,
          name: sheet.name,
          active: sheet.id === workbook.sheets.getActiveId(),
          ...(sheet.color ? { color: sheet.color } : {}),
        })),
      onAddSheetClick: () => this.#addWorkbookSheet(binding),
      onActivateSheetClick: (sheetId) => this.#activateWorkbookSheet(workbook, sheetId),
      onRenameSheet: (sheetId, name) => {
        const trimmed = name.trim();
        if (sheets.find((sheet) => sheet.id === sheetId)?.name === trimmed) return null;
        try {
          workbook.commands.run(RenameWorkbookSheetCommand, { sheetId, name });
        } catch (error) {
          if (error instanceof WorkbookError) {
            if (error.code === WorkbookErrorCode.duplicateSheetName) return 'A sheet with this name already exists.';
            if (error.code === WorkbookErrorCode.invalidSheetName) {
              return 'Invalid sheet name: avoid : \\ / ? * [ ], use at most 31 characters, and do not start or end with an apostrophe.';
            }
          }
          throw error;
        }
        return null;
      },
      onDeleteSheet: (sheetId) => workbook.commands.run(RemoveWorkbookSheetCommand, { sheetId }),
      onMoveSheet: (sheetId, targetSheetId, before) => {
        workbook.commands.run(MoveWorkbookSheetRelativeCommand, { sheetId, targetSheetId, before });
      },
      onTabDrag: (input) => workbook.commands.run(HandleWorkbookTabDragCommand, input).result,
    };
  }

  #createStatusBarModel(): SheetStatusBarModel {
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    const zoomEnabled = Boolean(editor?.queries.has(ReadSheetZoomQuery) && editor.commands.has(SetSheetZoomCommand));
    const scale = zoomEnabled ? editor!.queries.run(ReadSheetZoomQuery, undefined) : 1;
    return {
      statusText: this.#options.statusText ?? this.#getSelectionStatusText(),
      zoomText: zoomEnabled ? `${Math.round(scale * 100)}%` : this.#options.zoomText ?? '100%',
      zoomEnabled,
      ...(editor?.queries.has(ReadSheetFocusHighlightQuery) && editor.commands.has(SetSheetFocusHighlightCommand) ? {
        focusHighlightEnabled: editor.queries.run(ReadSheetFocusHighlightQuery, undefined),
        onViewOptionsClick: () => editor.commands.run(SetSheetFocusHighlightCommand, !editor.queries.run(ReadSheetFocusHighlightQuery, undefined)),
      } : {}),
      onZoomOutClick: () => this.#changeZoom(-0.1),
      onZoomInClick: () => this.#changeZoom(0.1),
    };
  }

  #changeZoom(step: number): void {
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor?.queries.has(ReadSheetZoomQuery) || !editor.commands.has(SetSheetZoomCommand)) return;
    editor.commands.run(SetSheetZoomCommand, editor.queries.run(ReadSheetZoomQuery, undefined) + step);
  }

  #addWorkbookSheet(binding: WebBottomBarWorkbookBinding): void {
    if (!binding.createSheetState) {
      this.#showToast('Add sheet needs a createSheetState callback');
      return;
    }
    const workbook = binding.editor;
    const sheets = workbook.observations.getSnapshot(WorkbookSheetListObservation);
    const ordinal = nextSheetOrdinal(sheets.map((sheet) => sheet.name));
    const sheet = {
      id: nextSheetId(
        sheets.map((candidate) => candidate.id),
        ordinal
      ),
      name: `Sheet${ordinal}`,
    };
    workbook.commands.run(AddWorkbookSheetCommand, {
      sheet,
      sheetState: binding.createSheetState({
        sheetId: sheet.id,
        name: sheet.name,
        index: sheets.length,
      }),
    });
    const sheetEditor = workbook.sheets.getActiveEditor();
    if (sheetEditor.commands.has(SelectRangeCommand)) {
      sheetEditor.commands.run(SelectRangeCommand, { anchor: [0, 0], focus: [0, 0] });
    }
    focusWebSheetSurface(this.#sheet?.surface);
  }

  #activateWorkbookSheet(workbook: WorkbookEditor, sheetId: string): void {
    if (sheetId === workbook.sheets.getActiveId()) return;
    workbook.commands.run(ActivateWorkbookSheetCommand, { sheetId });
  }

  #injectCSS(): void {
    if (this.#cssInjected) return;
    const style = document.createElement('style');
    style.setAttribute('data-sear-sheet-bottom-bar', '');
    style.textContent = SHEET_BOTTOM_BAR_CSS;
    document.head.appendChild(style);
    this.#styleElement = style;
    this.#cssInjected = true;
  }

  #showToast(message: string): void {
    if (!this.#container) return;
    const notice = this.#sheet?.notice ?? this.#standaloneNotice;
    notice.show(this.#container.ownerDocument, message);
  }

  #getSelectionStatusText(): string {
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor) return this.#options.workbook ? '' : formatSelectionStats(5994, 2997, 2);
    if (!editor.queries.has(GetSelection) || !editor.queries.has(ReadSheetCellDataQuery)) return '';
    const selection = editor.queries.run(GetSelection, undefined);
    const cells = editor.queries.run(ReadSheetCellDataQuery, undefined);
    if (!selection) return '';
    const [startRow, startColumn] = selection.start;
    const [endRow, endColumn] = selection.end;
    if (cells.summarizeRange) {
      const { sum, numericCount, nonEmptyCount } = cells.summarizeRange(startRow, startColumn, endRow, endColumn);
      return formatSelectionStats(sum, numericCount === 0 ? 0 : sum / numericCount, nonEmptyCount);
    }
    // Earlier cell readers expose only sparse iteration.
    if (!cells.forEachStoredInRange) return '';
    let sum = 0;
    let numericCount = 0;
    let count = 0;
    cells.forEachStoredInRange(startRow, startColumn, endRow, endColumn, (cell) => {
      if (cell.value === null || cell.value === undefined || cell.value === '') return;
      count++;
      if (typeof cell.value === 'number' && Number.isFinite(cell.value)) {
        sum += cell.value;
        numericCount++;
      }
    });
    const average = numericCount === 0 ? 0 : sum / numericCount;
    return formatSelectionStats(sum, average, count);
  }
}

function formatSelectionStats(sum: number, average: number, count: number): string {
  return [`Sum: ${sum}`, `Average: ${average}`, `Count: ${count}`].join('\u2003');
}

function nextSheetOrdinal(existingNames: readonly string[]): number {
  const used = new Set(
    existingNames
      .map((name) => /^Sheet(\d+)$/.exec(name)?.[1])
      .filter((ordinal): ordinal is string => ordinal !== void 0)
      .map((ordinal) => Number.parseInt(ordinal, 10))
  );
  let ordinal = 1;
  while (used.has(ordinal)) ordinal += 1;
  return ordinal;
}

function nextSheetId(existingIds: readonly string[], preferredOrdinal: number): string {
  const used = new Set(existingIds);
  let ordinal = preferredOrdinal;
  while (used.has(`sheet-${ordinal}`)) ordinal += 1;
  return `sheet-${ordinal}`;
}
