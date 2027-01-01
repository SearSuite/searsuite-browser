import { createWebWorkbookShortcutPlugin } from './createWebWorkbookShortcutPlugin';
import { ToolbarControlFactory, ToolbarSurfaceFactory, resolveToolbarSurfaces, type WebToolbarControls, type StatusNoticeAdapter, type WebToolbarSurfaces, type WebToolbarBindingPort, type WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
import { type PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';
import { type ShortcutEvent } from '@searsuite/sear-render-input';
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
import { GetSelectionStats, GetSelection, SelectRangeCommand } from '@searsuite/sear-plugin-selection';
import { UndoSheetCommand, RedoSheetCommand } from '@searsuite/sear-plugin-history';
import { CancelCutRangeCommand } from '@searsuite/sear-plugin-clipboard';
import { IsCellEditingQuery } from '@searsuite/sear-plugin-cell-editor';
import { ReadSheetFocusHighlightQuery, SetSheetFocusHighlightCommand, ReadSheetZoomQuery, SetSheetZoomCommand, SheetZoomObservation } from '@searsuite/sear-render';
import { ReadSheetCellDataQuery } from '@searsuite/sear-domain-sheet';
import { SHEET_BOTTOM_BAR_CSS } from './SheetBottomBarCSS';
import { WorkbookBottomBarAdapter } from '../SheetBottomBarAdapter';
import type { SheetStatusBarAdapter } from '../SheetStatusBarAdapter';
import type { SheetStatusBarModel, SheetTabBarModel } from '../SheetBottomBarModels';
import type { SheetTabBarAdapter } from '../SheetTabBarAdapter';
import { createWebBottomBarControls } from './createWebBottomBarControls';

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
  readonly tabBar?: SheetTabBarAdapter<HTMLElement, KeyboardEvent>;
  /** Optional status adapter. Hosts may provide a custom implementation. */
  readonly statusBar?: SheetStatusBarAdapter<HTMLElement>;
}

/** Browser DOM implementation of the bottom sheet tab/status bar. */
@Injectable()
export class WebBottomBar extends WorkbookBottomBarAdapter<HTMLElement, WebBottomBarMountOptions> {
  readonly #source: Platform | 'active-sheet';

  get #platform(): Platform | undefined {
    return this.#source === 'active-sheet' ? this.#sheet?.platform : this.#source;
  }

  /** DI token for resolving the browser bottom bar adapter. */
  public static readonly symbol = Symbol.for('WebBottomBar');

  #fallbackSurfaces: WebToolbarSurfaces | undefined;
  #standaloneNotice: StatusNoticeAdapter<Document> | undefined;
  #sheet: {
    platform: Platform;
    menu: WebToolbarPanel;
    notice: ReturnType<WebToolbarBindingPort['notice']>;
    surface: unknown;
    surfaces: WebToolbarSurfaces;
  } | undefined;
  #container: HTMLElement | null = null;
  #root: HTMLElement | null = null;
  #styleElement: HTMLStyleElement | null = null;
  #cssInjected = false;
  #options: WebBottomBarMountOptions = {};
  #controls: ReturnType<typeof createWebBottomBarControls> | undefined;
  #statusModel: SheetStatusBarModel | undefined;
  #unsubscribeWorkbookState: (() => void) | null = null;
  #unsubscribeActiveSheet: (() => void) | null = null;
  #unsubscribeZoom: (() => void) | null = null;
  #unsubscribeSheetCommands: (() => void) | null = null;
  #selectionStatusTimeout: { platform: Platform; handle?: number } | undefined;

  /** Constructs a bottom bar adapter bound to one platform. */
  constructor(@Inject(Platform.symbol) platform: Platform | 'active-sheet',
    @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
    @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls) {
    super();
    this.#source = platform;
    this.#fallbackSurfaces = surfaces ?? controls?.defaultSurfaces;
  }

  #defaults(): WebToolbarSurfaces {
    return this.#fallbackSurfaces ??= resolveToolbarSurfaces();
  }

  #focusActiveSheet(): void {
    const sheet = this.#sheet;
    sheet?.surfaces.focusSheetSurface(sheet.surface);
  }

  /** Include this feature in the Workbook's presentationPlugins before the first Sheet is mounted. */
  public createShortcutPlugin(): NonNullable<PresentationPluginOptions['presentationPlugins']>[number] {
    const bind = (bindings: WebToolbarBindingPort, surface: unknown, surfaces: WebToolbarSurfaces, platform: Platform) => {
      const sheet = {
        surface, surfaces, platform,
        menu: bindings.panel('workbook.tabs.menu'),
        notice: bindings.notice('workbook.tabs.notice', platform, 'sear-sheet-bottom-bar__toast'),
      };
      const release = bindings.shortcut('workbook.tabs', 100)((event) =>
        this.#sheet === sheet && this.#handleShortcut(event));
      this.#controls?.tabBar.bindMenu?.(sheet.menu);
      this.#sheet = sheet;
      return () => {
        if (this.#sheet === sheet) {
          this.#sheet = undefined;
          this.#controls?.tabBar.bindMenu?.(undefined);
        }
        release();
        bindings.dispose();
      };
    };
    return createWebWorkbookShortcutPlugin(this.#source, () => this.#defaults(), bind);
  }

  public mount(target: HTMLElement, options: WebBottomBarMountOptions = {}): void {
    const focusedSheetId = this.#controls?.tabBar.getFocusedSheetId?.();
    this.#releaseControls();
    this.#container = target;
    this.#options = options;
    this.#controls = createWebBottomBarControls(options);
    this.#controls.tabBar.bindMenu?.(this.#sheet?.menu);
    this.#injectCSS();
    this.#bindWorkbookObservations();
    if (!options.workbook) this.#render();
    if (focusedSheetId) this.#controls.tabBar.focusSheetTab?.(focusedSheetId);
  }

  #releaseControls(): void {
    this.#standaloneNotice?.close();
    this.#standaloneNotice = undefined;
    if (this.#controls) this.#sheet?.notice.close();
    this.#unbindWorkbookObservations();
    this.#controls?.tabBar.bindMenu?.(undefined);
    this.#controls?.tabBar.destroy();
    this.#controls?.statusBar.destroy();
    this.#controls = undefined;
    this.#statusModel = undefined;
    this.#root?.remove();
    this.#root = null;
  }

  public destroy(): void {
    this.#releaseControls();
    this.#styleElement?.remove();
    this.#container = null;
    this.#styleElement = null;
    this.#cssInjected = false;
    this.#options = {};
  }

  #render(): void {
    if (!this.#container || !this.#controls) return;
    this.#cancelSelectionStatusUpdate();
    const { tabBar, statusBar } = this.#controls;
    const tabs = this.#createTabBarModel();
    this.#statusModel = this.#createStatusBarModel();
    if (this.#root) {
      const focusedSheetId = tabBar.getFocusedSheetId?.();
      tabBar.update(tabs);
      statusBar.update(this.#statusModel);
      if (focusedSheetId) tabBar.focusSheetTab?.(focusedSheetId);
      return;
    }
    const root = this.#container.ownerDocument.createElement('div');
    root.className = 'sear-sheet-bottom-bar';
    this.#container.appendChild(root);
    this.#root = root;
    tabBar.mount(root, tabs);
    statusBar.mount(root, this.#statusModel);
  }

  #updateStatus(change: Partial<Pick<SheetStatusBarModel, 'statusText' | 'zoomText' | 'focusHighlightEnabled'>>): void {
    if (!this.#controls || !this.#statusModel) return;
    this.#statusModel = { ...this.#statusModel, ...change };
    this.#controls.statusBar.update(this.#statusModel);
  }

  /** Observes workbook state directly so every state producer keeps the tabs in sync. */
  #bindWorkbookObservations(): void {
    const workbook = this.#options.workbook?.editor;
    if (!workbook) return;
    // Both subscriptions synchronously deliver a snapshot. Mount once from the active editor.
    this.#unsubscribeWorkbookState = workbook.observations.subscribe(WorkbookSheetListObservation, () => {
      if (this.#root) this.#render();
    });
    this.#unsubscribeActiveSheet = workbook.observations.subscribe(WorkbookActiveSheetEditorObservation, () => {
      this.#bindZoomObservation();
      this.#bindSheetStatusUpdates();
      this.#render();
    });
  }

  #bindSheetStatusUpdates(): void {
    this.#unsubscribeSheetCommands?.();
    this.#unsubscribeSheetCommands = null;
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor) return;
    this.#unsubscribeSheetCommands = editor.commands.subscribe((event) => {
      if (event.phase !== CommandExecutionPhase.Completed) return;
      if (event.id === SetSheetFocusHighlightCommand.id) {
        this.#updateStatus({ focusHighlightEnabled: editor.queries.run(ReadSheetFocusHighlightQuery, undefined) });
        return;
      }
      if (this.#options.statusText !== undefined || !(event.result?.execution.operationCount)) return;
      this.#cancelSelectionStatusUpdate();
      const platform = this.#platform;
      if (!platform) return;
      const pending: { platform: Platform; handle?: number } = { platform };
      this.#selectionStatusTimeout = pending;
      pending.handle = platform.setTimeout(() => {
        if (this.#selectionStatusTimeout !== pending) return;
        this.#selectionStatusTimeout = undefined;
        this.#updateStatus({ statusText: this.#getSelectionStatusText() });
      }, SELECTION_STATUS_DELAY_MS);
    });
  }

  #cancelSelectionStatusUpdate(): void {
    const pending = this.#selectionStatusTimeout;
    this.#selectionStatusTimeout = undefined;
    if (pending?.handle !== undefined) pending.platform.clearTimeout(pending.handle);
  }

  #bindZoomObservation(): void {
    this.#unsubscribeZoom?.();
    this.#unsubscribeZoom = null;
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor?.queries.has(ReadSheetZoomQuery)) return;
    this.#unsubscribeZoom = editor.observations.subscribe(SheetZoomObservation, (scale) => {
      this.#updateStatus({ zoomText: `${Math.round(scale * 100)}%` });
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
      this.#focusActiveSheet();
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
      onHistory: (direction) => {
        const command = direction === 'undo' ? UndoSheetCommand : RedoSheetCommand;
        const { commands } = workbook.sheets.getActiveEditor();
        if (commands.has(command)) commands.run(command, void 0);
      },
      onCancelCut: () => {
        const { commands } = workbook.sheets.getActiveEditor();
        if (commands.has(CancelCutRangeCommand)) commands.run(CancelCutRangeCommand, undefined);
      },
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
    const { createSheetState } = binding;
    if (!createSheetState) {
      this.#showToast('Add sheet needs a createSheetState callback');
      return;
    }
    const workbook = binding.editor;
    const sheets = workbook.observations.getSnapshot(WorkbookSheetListObservation);
    const ordinal = nextSheetOrdinal(sheets.map((sheet) => sheet.name));
    const platform = this.#platform;
    if (!platform) return;
    const sheet = {
      id: platform.createId('sheet'),
      name: `Sheet${ordinal}`,
    };
    if (!this.#tryActivation(() => workbook.commands.run(AddWorkbookSheetCommand, {
      sheet,
      sheetState: createSheetState.call(binding, {
        sheetId: sheet.id,
        name: sheet.name,
        index: sheets.length,
      }),
    }))) return;
    const sheetEditor = workbook.sheets.getActiveEditor();
    if (sheetEditor.commands.has(SelectRangeCommand)) {
      sheetEditor.commands.run(SelectRangeCommand, { anchor: [0, 0], focus: [0, 0] });
    }
    this.#focusActiveSheet();
  }

  #activateWorkbookSheet(workbook: WorkbookEditor, sheetId: string): void {
    if (sheetId === workbook.sheets.getActiveId()) return;
    this.#tryActivation(() => workbook.commands.run(ActivateWorkbookSheetCommand, { sheetId }));
  }

  #tryActivation(activate: () => void): boolean {
    try {
      activate();
      return true;
    } catch (error) {
      if (!(error instanceof WorkbookError) || error.code !== WorkbookErrorCode.editRejected) throw error;
      this.#focusActiveSheet();
      return false;
    }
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
    const platform = this.#platform;
    if (!this.#container || !platform) return;
    const notice = this.#sheet?.notice ??
      (this.#standaloneNotice ??= this.#defaults().createNotice(platform, 'sear-sheet-bottom-bar__toast'));
    notice.show(this.#container.ownerDocument, message);
  }

  #getSelectionStatusText(): string {
    const editor = this.#options.workbook?.editor.sheets.getActiveEditor();
    if (!editor) return this.#options.workbook ? '' : formatSelectionStats(5994, 2997, 2);
    if (editor.queries.has(GetSelectionStats)) {
      const { sum, numericCount, nonEmptyCount } = editor.queries.run(GetSelectionStats, undefined);
      return formatSelectionStats(sum, numericCount === 0 ? 0 : sum / numericCount, nonEmptyCount);
    }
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
      .map((name) => /^Sheet(\d+)$/i.exec(name)?.[1])
      .filter((ordinal): ordinal is string => ordinal !== void 0)
      .map((ordinal) => Number.parseInt(ordinal, 10))
  );
  let ordinal = 1;
  while (used.has(ordinal)) ordinal += 1;
  return ordinal;
}
