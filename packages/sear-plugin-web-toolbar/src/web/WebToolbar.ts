import { ToolbarControlFactory } from '../ToolbarControlFactory';
import { ToolbarSurfaceFactory } from '../ToolbarSurfaceFactory';
import type { CellNumberFormatMenuAdapter } from '../CellNumberFormatMenuAdapter';
import { createToolbarControls, type WebToolbarControls } from './WebToolbarControlFactory';
import { resolveToolbarSurfaces, type WebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import type { DropdownControllerAdapter } from '../DropdownControllerAdapter';
import type { CheckboxControllerAdapter } from '../CheckboxControllerAdapter';
import type { DataValidationDialogAdapter } from '../DataValidationDialogAdapter';
import type { CellHighlightDialogAdapter } from '../CellHighlightDialogAdapter';
import type { SheetFindReplaceDialogAdapter } from '../SheetFindReplaceDialogAdapter';
import type { SheetFilterDialogAdapter } from '../SheetFilterDialogAdapter';
import type { SheetSortDialogAdapter } from '../SheetSortDialogAdapter';
import type { DataValidationFeedbackAdapter } from '../DataValidationFeedbackAdapter';
import type { SheetContextMenuAdapter } from '../SheetContextMenuAdapter';
import type { SheetFreezeMenuAdapter } from '../SheetFreezeMenuAdapter';
import type { CellBorderMenuAdapter } from '../CellBorderMenuAdapter';
import { createToolbarAdapters } from './WebToolbarAdapterFactory';
import { ToolbarAdapterFactory } from '../ToolbarAdapterFactory';
import type { FormulaAssistAdapter } from '../FormulaAssistAdapter';
import { type WebToolbarBindingPort, type WebToolbarDialog, type WebToolbarHint, type WebToolbarPanel, type WebToolbarShortcut } from './WebToolbarBindings';
import { registerToolbarPopovers } from '../ToolbarBindingsAdapter';
import type { InlineStyleState } from '@searsuite/sear-domain-doc';
import {
  HideSheetRowsCommand,
  HideSheetColumnsCommand,
  UnhideSheetRowsCommand,
  UnhideSheetColumnsCommand,
} from '@searsuite/sear-plugin-resize';
import { FileDownload } from '@searsuite/sear-foundation-platform';
import { ReadDropdownCellQuery, DropdownPickerRequest } from '@searsuite/sear-plugin-dropdown';
import { InsertCheckboxesCommand, ReadCheckboxRangeQuery } from '@searsuite/sear-plugin-checkbox';
import { ClearRangeStylesCommand } from '@searsuite/sear-plugin-clear-style';
import { StartFormatPainterCommand, FormatPainterObservation } from '@searsuite/sear-plugin-format-painter';
import { SearCoreSheet } from '@searsuite/sear-assembly-core';
import {
  ClearRangeContentsCommand,
  CommandExecutionPhase,
  DeleteColumnCommand,
  DeleteRowCommand,
  InsertColumnCommand,
  InsertRowCommand,
  PresentationCommandBus,
  SheetCommandBus,
  SheetQueryRegistry,
  ReadSheetDisplayedCellQuery,
  type SheetRangeInput,
} from '@searsuite/sear-assembly-commands';
import { CellFormats, CellType, type CellFormat } from '@searsuite/sear-domain-cell-types';
import { FormulaBatchFlushedEventType, IFormulaResultProvider } from '@searsuite/sear-domain-formula-engine';
import { FormulaCalculationTraceObservation } from '@searsuite/sear-plugin-formula';
import { columnIndexToLabel } from '@searsuite/sear-foundation-utils';
import { stringToRichDoc } from '@searsuite/sear-domain-doc';
import {
  SetRangeAlignmentCommand,
  SetRangeVerticalAlignmentCommand,
  SheetHorizontalAlignment,
  SheetVerticalAlignment,
  readSheetCellAlignments,
  readSheetCellVerticalAlignments,
  type AlignmentMatrix,
  type VerticalAlignmentMatrix,
} from '@searsuite/sear-plugin-alignment';
import { readSheetCellFills, SetRangeCellFillCommand, type SheetCellFill } from '@searsuite/sear-plugin-cell-fill';
import {
  ClearDuplicateHighlightsCommand,
  DeleteDuplicateRowsCommand,
  HighlightDuplicateRowsCommand,
  SheetDuplicateKeepMode,
} from '@searsuite/sear-plugin-duplicate';
import {
  AdjustRangeCellFormatDecimalPlacesCommand,
  ReadRangeCellProtectionQuery,
  ReadSheetCellFormatQuery,
  SetRangeCellProtectionCommand,
  SetRangeTextWrapCommand,
  SetRangeTextIndentCommand,
  ReadSheetCellTextStyleQuery,
  readSheetCellTextStyles,
  SetRangeCellFormatCommand,
} from '@searsuite/sear-plugin-cell-format';
import { Injectable, Inject } from '@searsuite/sear-foundation-di';
import { Platform } from '@searsuite/sear-foundation-platform';
import { UserInteractionService } from '@searsuite/sear-foundation-user-interaction';
import { Rect as RectRange } from '@searsuite/sear-foundation-rect';
import { SelectRangeCommand, SheetSelectionPlugin } from '@searsuite/sear-plugin-selection';
import { GetSelection, GetSelections, ClearSelectedContentsCommand, selectedAxisIntervals, visibleSelectionRanges } from '@searsuite/sear-plugin-selection';
import { SheetClipboardError, SheetClipboardErrorCode } from '@searsuite/sear-plugin-clipboard';
import {
  CopyRangeCommand,
  CutRangeCommand,
  PasteRangeCommand,
} from '@searsuite/sear-plugin-clipboard';
import {
  SheetHistoryStatusProvider,
  type SheetHistoryStatus,
} from '@searsuite/sear-plugin-history';
import { TOOLBAR_CSS } from './ToolbarCSS';
import { SheetToolbarAdapter } from '../SheetToolbarAdapter';
import { SheetRangeMoveRejectedError } from '@searsuite/sear-assembly-plugin';
import { SheetToolbarControlId } from '../SheetToolbarControlId';
import { ensureSheetToolbarCommands } from '../SheetToolbarCommands';
import {
  CommitCellEditCommand,
  FormulaInputAssistObservation,
  HandleDocumentInputCommand,
  IsCellEditingQuery,
  SetCellInlineStyleCommand,
  SetRangeCellTextStyleCommand,
  StartFormulaBarEditCommand,
  SetFormulaBarDraftCommand,
} from '@searsuite/sear-plugin-cell-editor';
import { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import type { SheetContextAction } from '../SheetContextMenuAdapter';
import {
  readSheetCellMerges,
  AnalyzeMergeCellsQuery,
  SheetCellMergeConfirmationError,
  ToggleMergeCellsCommand,
} from '@searsuite/sear-plugin-cell-merge';
import { SheetEmbeddedEditor, SheetEmbeddedEditHistoryObservation, SheetEmbeddedInlineStyleObservation, type SheetEmbeddedEditHistoryState } from '@searsuite/sear-sheet-editor-contract';
import {
  ReadSheetCellDataQuery,
  readSheetColumnSizes,
  readSheetDataMatrix,
  readSheetRowSizes,
  readSheetRowVisibility,
} from '@searsuite/sear-domain-sheet';
import { ClipboardPlugin, FocusPlugin, ShortcutPlugin, type ShortcutEvent, TextInput } from '@searsuite/sear-render-input';
import { PointerPlugin } from '@searsuite/sear-render-cursor';
import type { CellFormatDialogAdapter } from '../CellFormatDialogAdapter';
import {
  ReadSheetCellBorderQuery,
  SetRangeCellBorderCommand,
  SheetBorderPreset,
  type SheetBorderStroke,
} from '@searsuite/sear-plugin-cell-border';
import {
  CellHighlightKind,
  ClearCellHighlightRulesCommand,
  ReadCellHighlightRulesQuery,
  AddCellHighlightRuleCommand,
  type CellHighlightCondition,
} from '@searsuite/sear-plugin-cell-highlight';
import type { ConditionalRuleBounds, ConditionalRuleRow } from '../ConditionalRuleList';
import {
  CanEvaluateDataValidationKindQuery,
  DataValidationKind,
  DataValidationWarningObservation,
  ReadDataValidationRulesQuery,
  SetDataValidationRuleCommand,
} from '@searsuite/sear-plugin-data-validation';
import { dataValidationKindLabels } from '../dataValidationKindLabels';
import { inferSheetSortHeader, SheetSortDirection, SortSheetRangeCommand } from '@searsuite/sear-plugin-sort';
import {
  ClearSheetFilterCommand,
  CreateSheetFilterCommand,
  CreateSheetFilterViewCommand,
  ReadSheetFilterQuery,
  ReapplySheetFilterCommand,
  SetSheetColumnFilterCommand,
} from '@searsuite/sear-plugin-filter';
import { inferAdjacentDataRange } from '../inferAdjacentDataRange';
import { readSheetFixedRows, SetSheetRowsFixedCommand } from '@searsuite/sear-plugin-fixed-row';
import { readSheetFreeze, SetSheetFreezeCommand } from '@searsuite/sear-plugin-freeze';
import { registerToolbarPicker } from '../ToolbarPickerBindings';
import type { SheetDeleteCellsDialogAdapter, SheetDeleteCellsMode } from '../SheetDeleteCellsDialogAdapter';
import type { SheetGoToDialogAdapter, SheetGoToChoice } from '../SheetGoToDialogAdapter';
import type { SheetHyperlinkDialogAdapter, SheetHyperlinkDraft } from '../SheetHyperlinkDialogAdapter';
import { parseAddress, NameBoxNavigationAdapter } from '../NameBoxNavigationAdapter';
import { GetSheetDataRegion, MoveSheetRangeCommand, findSheetSelectionMatches } from '@searsuite/sear-plugin-selection';
import { SheetAdditionalSelectionMode } from '@searsuite/sear-plugin-selection';
import { ActionPlugin, createSheetPointerPosition, getSheetRangePositionRect, OverlayPlugin, I18nPlugin, type SheetPointerPosition } from '@searsuite/sear-render';
import {
  FindSheetMatchPageQuery,
  ReadSheetFindRevisionQuery,
  ReplaceAllSheetMatchesCommand,
  ReplaceSheetMatchCommand,
} from '@searsuite/sear-plugin-find-replace';

/** Shared DOM mount and command routing for Sheet toolbars with independently supplied controls. */
@Injectable()
export abstract class SheetToolbarPresenter extends SheetToolbarAdapter {
  readonly #searCore: SearCoreSheet;
  readonly #embeddedEditor: SheetEmbeddedEditor;
  readonly #sharedSheetFilter: WebToolbarDialog;
  readonly #sharedSheetSort: WebToolbarDialog;
  readonly #sharedCellHighlight: WebToolbarDialog;
  readonly #sharedDataValidation: WebToolbarDialog;
  readonly #duplicateDialog: WebToolbarPanel;
  readonly #validationHint: WebToolbarHint;
  protected readonly platform: Platform;
  protected readonly queries: SheetQueryRegistry | undefined;
  protected readonly observations: ObservationRegistry | undefined;
  protected readonly commands: SheetCommandBus | undefined;
  protected readonly fileDownload: FileDownload | undefined;
  protected readonly sheetTextInput: TextInput | undefined;
  readonly #adapters: ToolbarAdapterFactory;
  readonly #sheetNavigation: NameBoxNavigationAdapter | undefined;
  readonly #notice: ReturnType<WebToolbarBindingPort['notice']>;
  readonly #releaseActions: Array<() => void> = [];
  readonly #actions: ActionPlugin;
  readonly #userInteraction: UserInteractionService;
  readonly #history: SheetHistoryStatusProvider | undefined;
  readonly #formulaResults: IFormulaResultProvider | undefined;
  readonly #disposeShortcuts: () => void;
  protected readonly bindings: WebToolbarBindingPort;
  protected readonly surfaces: WebToolbarSurfaces;
  readonly #controls: WebToolbarControls;
  readonly #formats: CellNumberFormatMenuAdapter;
  readonly #dropdownBindings: { shortcut: WebToolbarShortcut; panel: WebToolbarPanel };
  readonly #checkboxBindings: { shortcut: WebToolbarShortcut; panel: WebToolbarPanel };
  readonly #clearStyleBinding: ReturnType<WebToolbarControls['createClearStyleBinding']>;
  readonly #clearStyleShortcut: WebToolbarShortcut;
  readonly #painterBinding: ReturnType<WebToolbarControls['createFormatPainterBinding']>;
  readonly #painterShortcut: WebToolbarShortcut;
  readonly #findOverlay: WebToolbarPanel;
  readonly #popovers: WebToolbarPanel;

  /** DI token for resolving the web toolbar adapter. */
  public static readonly symbol = Symbol.for('WebToolbar');

  /** Host element supplied by mount(). */
  #container: HTMLElement | null = null;
  /** Root toolbar element inserted into the host. */
  #toolbarRoot: HTMLElement | null = null;
  /** Style element containing toolbar CSS. */
  #styleElement: HTMLStyleElement | null = null;
  /** Whether CSS has already been injected for this toolbar instance. */
  #cssInjected = false;
  /** Active history-status subscription for the mounted toolbar. */
  #disposeHistoryStatus: (() => void) | null = null;
  #disposeEditHistoryStatus: (() => void) | null = null;
  #editHistoryState: SheetEmbeddedEditHistoryState | null = null;
  /** Active embedded-editor inline-style subscription for the mounted toolbar. */
  #disposeInlineStyleObservation: (() => void) | null = null;
  /** Active command lifecycle subscription used to refresh the selected number format. */
  #disposeCellFormatStatus: (() => void) | null = null;
  #disposeDataValidationWarning: (() => void) | null = null;
  #disposeDataValidationStatus: (() => void) | null = null;
  readonly #disposeFilterHeaderPointer: () => void;
  #disposeContextMenu: (() => void) | null = null;
  #contextMenuPriorSelection: { anchor: [number, number]; focus: [number, number] } | null | undefined;
  /** Latest inline-style state published by the active embedded edit session. */
  #inlineStyleState: InlineStyleState | null = null;
  /** Command bus used by the web toolbar. */
  readonly #commandBus: SheetCommandBus | null;
  #cellNumberFormatDialog: CellFormatDialogAdapter | null = null;
  readonly #cellBorderMenu: CellBorderMenuAdapter<Document, HTMLElement>;
  #cellHighlightDialog: CellHighlightDialogAdapter | null = null;
  #dataValidationDialog: DataValidationDialogAdapter | null = null;
  #dataValidationFeedback: DataValidationFeedbackAdapter | null = null;
  #sheetSortDialog: SheetSortDialogAdapter | null = null;
  #sheetFilterDialog: SheetFilterDialogAdapter | null = null;
  #findReplaceDialog: SheetFindReplaceDialogAdapter | null = null;
  #deleteCellsDialog: SheetDeleteCellsDialogAdapter | null = null;
  #goToDialog: SheetGoToDialogAdapter | null = null;
  #hyperlinkDialog: SheetHyperlinkDialogAdapter | null = null;
  readonly #freezeMenu: SheetFreezeMenuAdapter<HTMLElement>;
  readonly #contextMenu: SheetContextMenuAdapter;
  #dropdownController: DropdownControllerAdapter | null = null;
  #checkboxController: CheckboxControllerAdapter | null = null;
  #disposeClearStyle: (() => void) | null = null;
  #disposeFormatPainter: (() => void) | null = null;
  #mergePending = false;
  #formulaAssist: FormulaAssistAdapter | null = null;
  #disposeFormulaTrace: (() => void) | undefined;

  /** Constructs the toolbar adapter for one sheet editor. */
  constructor(
    @Inject(SearCoreSheet.symbol) searCore: SearCoreSheet,
    @Inject(Platform.symbol) platform: Platform,
    @Inject(SheetEmbeddedEditor.symbol) embeddedEditor: SheetEmbeddedEditor,
    @Inject(UserInteractionService.symbol)
    userInteraction: UserInteractionService,
    @Inject(PresentationCommandBus.symbol) presentation: PresentationCommandBus,
    @Inject(OverlayPlugin.symbol) overlays: OverlayPlugin,
    @Inject(I18nPlugin.symbol) i18n: I18nPlugin,
    @Inject(ShortcutPlugin.symbol) shortcuts: ShortcutPlugin,
    @Inject(ClipboardPlugin.symbol) clipboard: ClipboardPlugin,
    @Inject(ActionPlugin.symbol) actions: ActionPlugin,
    @Inject(PointerPlugin.symbol) pointer: PointerPlugin<SheetPointerPosition>,
    @Inject(FocusPlugin.symbol) focus: FocusPlugin,
    @Inject(SheetCommandBus.symbol) commands?: SheetCommandBus,
    @Inject(SheetHistoryStatusProvider.symbol)
    history?: SheetHistoryStatusProvider,
    @Inject(SheetQueryRegistry.symbol)
    queries?: SheetQueryRegistry,
    @Inject(ObservationRegistry.symbol)
    observations?: ObservationRegistry,
    @Inject(FileDownload.symbol) fileDownload?: FileDownload,
    @Inject(TextInput.symbol) sheetTextInput?: TextInput,
    @Inject(IFormulaResultProvider.symbol) formulaResults?: IFormulaResultProvider,
    @Inject(ToolbarAdapterFactory.symbol, { optional: true }) adapters?: ToolbarAdapterFactory,
    @Inject(NameBoxNavigationAdapter.symbol, { optional: true }) sheetNavigation?: NameBoxNavigationAdapter,
    @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
    @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls,
  ) {
    super();
    this.platform = platform;
    this.queries = queries;
    this.observations = observations;
    this.commands = commands;
    this.fileDownload = fileDownload;
    this.sheetTextInput = sheetTextInput;
    this.#actions = actions;
    this.#searCore = searCore;
    this.#embeddedEditor = embeddedEditor;
    this.#userInteraction = userInteraction;
    this.#history = history;
    this.#formulaResults = formulaResults;
    this.surfaces = resolveToolbarSurfaces(surfaces, controls);
    this.#controls = controls ?? createToolbarControls(this.surfaces);
    this.#formats = this.#controls.createCellNumberFormatMenu();
    this.bindings = this.surfaces.createBindings(presentation, overlays, shortcuts, focus);
    this.#sharedSheetFilter = this.bindings.dialog('sheet.filter.dialog');
    this.#sharedSheetSort = this.bindings.dialog('sheet.sort.dialog');
    this.#sharedCellHighlight = this.bindings.dialog('sheet.cellHighlight');
    this.#sharedDataValidation = this.bindings.dialog('sheet.dataValidation');
    this.#duplicateDialog = this.bindings.panel('sheet.duplicates.dialog');
    this.#validationHint = this.bindings.hint('sheet.validation.hint');
    this.#sheetNavigation = sheetNavigation;
    this.#adapters = adapters ?? createToolbarAdapters(
      this.bindings.hint('sheet.formula.hint'), () => this.#searCore.renderEngine?.renderContext?.getRoot(), sheetTextInput,
    );
    this.#notice = this.bindings.notice('sheet.toolbar.notice', platform, 'sear-toolbar__toast');
    this.#dropdownBindings = registerToolbarPicker(this.bindings, 'dropdown');
    this.#checkboxBindings = registerToolbarPicker(this.bindings, 'checkbox');
    this.#clearStyleBinding = this.#controls.createClearStyleBinding();
    this.#clearStyleShortcut = this.#clearStyleBinding.register(this.bindings);
    this.#painterBinding = this.#controls.createFormatPainterBinding();
    this.#painterShortcut = this.#painterBinding.register(this.bindings);
    this.#findOverlay = this.bindings.panel('sheet.findReplace');
    this.#popovers = registerToolbarPopovers(this.bindings);
    this.#disposeShortcuts = shortcuts.register({
      key: 'sheet.toolbar',
      priority: 40,
      when: () => !!this.#container && !this.#isCellEditing(),
      handle: (event) => this.#handleShortcut(event),
    });
    this.#freezeMenu = this.#controls.createSheetFreezeMenu(platform, presentation, overlays, this.surfaces);
    this.#cellBorderMenu = this.#controls.createCellBorderMenu(platform, presentation, overlays, this.surfaces);
    this.#contextMenu = this.#controls.createSheetContextMenu(platform, presentation, overlays, i18n, this.surfaces);
    this.#commandBus = this.commands ?? null;
    this.#disposeFilterHeaderPointer = this.#controls.createSheetFilterHeaderBinding().bind(pointer, (column) => {
      if (!this.#container || !this.#commandBus || !this.queries || this.#isCellEditing()) return false;
      this.#sheetFilterDialog ??= this.#controls.createSheetFilterDialog(this.#sharedSheetFilter, this.#commandBus, this.queries, this.platform);
      this.#sheetFilterDialog.open(column);
      return true;
    });
    for (const action of ['copy', 'cut', 'paste'] as const) {
      this.#releaseActions.push(actions.register({
        key: 'sheet.clipboard.' + action, priority: 0, group: 'sheet.clipboard',
        label: () => i18n.text('sheet.menu.' + action),
        when: () => !!this.#container && !!this.#commandBus,
        run: () => {
          const editing = this.queries?.has(IsCellEditingQuery) && this.#isCellEditing();
          const operation = action === 'paste' ? 'Pasting into' : action === 'cut' ? 'Cutting' : 'Copying';
          if (!editing && this.#rejectMultipleRanges(operation)) return false;
          const handled = clipboard.invoke(action, { onError: (error) => this.#onPasteError(error) });
          // Return the active draft's focus while the user action still owns it. Clipboard
          // completion may arrive after another control or editor has gained focus.
          if (handled && editing) this.sheetTextInput?.refocus();
          return handled;
        },
      }));
    }
    if (!this.commands) {
      this.platform.warn('WebToolbar command-backed actions are unavailable: SheetCommandBus is missing.');
    }
  }

  /** Releases editor-local contributions when the DI container is disposed. */
  public dispose(): void {
    this.unmount();
    this.#disposeShortcuts();
    for (const release of this.#releaseActions.splice(0)) release();
    this.#disposeFilterHeaderPointer();
    this.bindings.dispose();
    this.#contextMenu.dispose();
    this.#cellBorderMenu.dispose();
    this.#freezeMenu.dispose();
  }

  /** Only claim shortcuts for available commands on a mounted grid. */
  #handleShortcut({ key, ctrlKey, metaKey, altKey, shiftKey, fallback }: ShortcutEvent): boolean {
    if (fallback || altKey) return false;
    const primary = ctrlKey || metaKey;
    const letter = key.toLowerCase();
    if (primary && letter === 'f' && this.#commandBus?.has(ReplaceSheetMatchCommand.id) &&
        this.queries?.has(FindSheetMatchPageQuery) && this.queries.has(ReadSheetFindRevisionQuery)) {
      this.#openFindReplaceDialog();
      return true;
    }
    if (key === 'F5' && !primary && !shiftKey && this.#getSelectionRange() && this.#commandBus?.has(SelectRangeCommand)) {
      (this.#goToDialog ??= this.#adapters.createGoTo()).open(
        (choice, address) => this.#goToSelection(choice, address),
        () => {
          // The modal may restore focus before its input selection leaves the document.
          this.surfaces.focusSheetSurface(this.#searCore.renderEngine?.renderContext?.getRoot());
          this.sheetTextInput?.refocus();
        }
      );
      return true;
    }
    if (!primary) return false;
    const style = shiftKey ? (letter === 'x' ? 'strikethrough' : undefined)
      : letter === 'b' ? 'bold' : letter === 'i' ? 'italic' : letter === 'u' ? 'underline' : undefined;
    if (style && this.#commandBus?.has(SetRangeCellTextStyleCommand)) {
      this.#toggleEmbeddedInlineStyle(style);
      return true;
    }
    if (!['1', 'l', 'k', '-', '_'].includes(letter)) return false;
    const selection = this.#getSelectionRange();
    if (!selection) return false;
    if (shiftKey) {
      if (letter !== 'l' || !this.#commandBus?.has(CreateSheetFilterCommand) ||
          !this.#commandBus.has(ClearSheetFilterCommand) || !this.queries?.has(ReadSheetFilterQuery)) return false;
      this.#toggleSheetFilter();
      return true;
    }
    if (key === '1' && this.queries?.has(ReadSheetCellFormatQuery)) {
      this.#openCellFormatDialog();
      return true;
    }
    if ((key === '-' || key === '_') && this.#commandBus?.has(MoveSheetRangeCommand)) {
      (this.#deleteCellsDialog ??= this.#adapters.createDeleteCells()).open((mode) => {
        try {
          this.#deleteSelectedCells(mode);
        } catch (error) {
          if (!(error instanceof SheetRangeMoveRejectedError)) throw error;
          this.#showToast(error.message);
        }
      });
      return true;
    }
    if (letter !== 'k' || !this.#commandBus?.has(StartFormulaBarEditCommand)) return false;
    const [row, column] = selection.anchor;
    const display = this.queries?.has(ReadSheetDisplayedCellQuery)
      ? this.queries.run(ReadSheetDisplayedCellQuery, { row, column })
      : undefined;
    (this.#hyperlinkDialog ??= this.#adapters.createHyperlink()).open(
      display?.text ?? '',
      (draft) => this.#insertHyperlink(draft),
      () => this.surfaces.focusSheetSurface(this.#searCore.renderEngine?.renderContext?.getRoot()),
      display?.hyperlink,
    );
    return true;
  }

  /** Mounts the toolbar into a host DOM element. */
  public mount(target: unknown): void {
    this.unmount();
    this.#container = target as HTMLElement;
    this.#injectCSS();
    this.#buildToolbar();
    this.#bindHistoryStatus();
    this.#bindInlineStyleObservation();
    this.#bindCellFormatStatus();
    const sheetSurface = this.#searCore.renderEngine?.renderContext?.getRoot();
    if (sheetSurface instanceof Element) {
      const disposePointer = this.platform.addEventListener(
        document,
        'pointerdown',
        (event) => {
          const pointer = event as PointerEvent;
          this.#contextMenuPriorSelection =
            pointer.button === 2 && pointer.target instanceof Node && sheetSurface.contains(pointer.target)
              ? this.#getSelectionRange()
              : undefined;
        },
        { capture: true }
      );
      const disposeMenu = this.platform.addEventListener(sheetSurface, 'contextmenu', (event) =>
        this.#openSheetContextMenu(sheetSurface, event as MouseEvent)
      );
      this.#disposeContextMenu = () => {
        disposePointer();
        disposeMenu();
        this.#contextMenuPriorSelection = undefined;
      };
    }
    if (this.observations?.has(DataValidationWarningObservation)) {
      this.#disposeDataValidationWarning = this.observations.subscribe(
        DataValidationWarningObservation,
        ({ message }) => this.#showToast(message)
      );
    }
    if (this.queries?.has(ReadDataValidationRulesQuery) && this.#commandBus) {
      this.#dataValidationFeedback = this.#controls.createDataValidationFeedback(
        this.#validationHint,
        this.#searCore,
        this.queries,
        () => this.#getSelectionRange(),
        this.platform
      );
      this.#dataValidationFeedback.refresh();
      this.#disposeDataValidationStatus = this.#commandBus.subscribe((event) => {
        if (event.phase === CommandExecutionPhase.Completed) this.#dataValidationFeedback?.refresh();
      });
    }
    if (this.observations?.has(FormulaInputAssistObservation) && this.#commandBus) {
      this.#formulaAssist = this.#adapters.createFormulaAssist(this.observations, this.#commandBus);
    }
    if (this.observations?.has(FormulaCalculationTraceObservation)) {
      this.#disposeFormulaTrace = this.observations.subscribe(FormulaCalculationTraceObservation, (event) => {
        if (event.type !== FormulaBatchFlushedEventType) return;
        const first = event.circularReferences?.[0];
        if (first) this.#showToast(`Circular reference found at ${columnIndexToLabel(first.col)}${first.row + 1}.`);
      });
    }
  }

  /** Releases the current mount without disposing the toolbar's editor-local bindings. */
  public override unmount(): void {
    if (this.#container) this.destroy();
  }

  /** Removes DOM nodes and subscriptions owned by the toolbar. */
  public destroy(): void {
    this.#disposeFormulaTrace?.();
    this.#disposeFormulaTrace = undefined;
    this.#disposeContextMenu?.();
    this.#disposeContextMenu = null;
    this.#contextMenu.close();
    this.#notice.close();
    this.#duplicateDialog.close();
    this.#dropdownController?.destroy();
    this.#dropdownController = null;
    this.#checkboxController?.destroy();
    this.#checkboxController = null;
    this.#disposeClearStyle?.();
    this.#disposeClearStyle = null;
    this.#disposeFormatPainter?.();
    this.#disposeFormatPainter = null;
    this.#formulaAssist?.destroy();
    this.#formulaAssist = null;
    this.#disposeHistoryStatus?.();
    this.#disposeHistoryStatus = null;
    this.#disposeEditHistoryStatus?.();
    this.#disposeEditHistoryStatus = null;
    this.#editHistoryState = null;
    this.#disposeInlineStyleObservation?.();
    this.#disposeInlineStyleObservation = null;
    this.#disposeCellFormatStatus?.();
    this.#disposeCellFormatStatus = null;
    this.#disposeDataValidationWarning?.();
    this.#disposeDataValidationWarning = null;
    this.#disposeDataValidationStatus?.();
    this.#disposeDataValidationStatus = null;
    this.#inlineStyleState = null;
    this.#cellNumberFormatDialog?.destroy();
    this.#cellNumberFormatDialog = null;
    this.#cellBorderMenu.close();
    this.#cellHighlightDialog?.destroy();
    this.#cellHighlightDialog = null;
    this.#dataValidationDialog?.destroy();
    this.#dataValidationDialog = null;
    this.#dataValidationFeedback?.destroy();
    this.#dataValidationFeedback = null;
    this.#sheetSortDialog?.destroy();
    this.#sheetSortDialog = null;
    this.#sheetFilterDialog?.destroy();
    this.#sheetFilterDialog = null;
    this.#findReplaceDialog?.destroy();
    this.#findReplaceDialog = null;
    this.#deleteCellsDialog?.destroy();
    this.#deleteCellsDialog = null;
    this.#goToDialog?.destroy();
    this.#goToDialog = null;
    this.#hyperlinkDialog?.destroy();
    this.#hyperlinkDialog = null;
    this.#freezeMenu.close();
    if (this.#toolbarRoot && this.#toolbarRoot.parentNode) {
      this.#toolbarRoot.dispatchEvent(new Event('sear-toolbar-destroy'));
      this.#toolbarRoot.parentNode.removeChild(this.#toolbarRoot);
    }
    if (this.#styleElement && this.#styleElement.parentNode) {
      this.#styleElement.parentNode.removeChild(this.#styleElement);
    }
    this.#toolbarRoot = null;
    this.#container = null;
    this.#cssInjected = false;
  }

  /** Injects toolbar CSS into document.head once per toolbar instance. */
  #injectCSS(): void {
    if (this.#cssInjected) return;
    const style = document.createElement('style');
    style.setAttribute('data-sear-toolbar', '');
    style.textContent = TOOLBAR_CSS;
    document.head.appendChild(style);
    this.#styleElement = style;
    this.#cssInjected = true;
  }

  /** Builds the toolbar and appends its root to the host container. */
  #buildToolbar(): void {
    if (!this.#container) return;

    if (this.#commandBus) ensureSheetToolbarCommands(this.#commandBus, this.#searCore);
    const root = this.#controls.createLayout().create(
      this.#popovers,
      () => void 0,
      this.#handleReplicaSelection.bind(this),
      (label) => this.#canEvaluateDataValidationLabel(label),
      (anchor) => {
        if (
          this.queries?.has(IsCellEditingQuery) &&
          this.queries.run(IsCellEditingQuery, void 0) &&
          this.sheetTextInput
        )
          this.sheetTextInput.refocus();
        else anchor.focus();
      }
    );

    this.#container.appendChild(root);
    this.#toolbarRoot = root;
    this.#wireCommandBackedControls(root);
    root
      .querySelector<HTMLButtonElement>(`[data-testid="${SheetToolbarControlId.CellFill}"]`)
      ?.addEventListener('click', () => this.#refreshFillPalette());
    const dropdownButton = root.querySelector<HTMLButtonElement>('[data-testid="toolbar-dropdown"]');
    if (
      dropdownButton &&
      this.#commandBus &&
      this.queries?.has(ReadDropdownCellQuery) &&
      this.observations?.has(DropdownPickerRequest)
    ) {
      this.#dropdownController = this.#controls.createDropdownController(
        this.#dropdownBindings,
        dropdownButton,
        this.#searCore.renderEngine.renderContext.getRoot(),
        this.platform,
        this.#commandBus,
        this.queries,
        this.observations,
        (ruleId) => {
          if (!this.#dataValidationDialog && this.#commandBus && this.queries)
            this.#dataValidationDialog = this.#controls.createDataValidationDialog(
              this.#sharedDataValidation,
              this.#commandBus,
              this.queries,
              () => this.#getSelectionRange(),
              this.platform,
              () => this.#getSelectionRanges(),
              (kind) => this.#canEvaluateDataValidationKind(kind),
              this.surfaces,
            );
          const existing =
            ruleId &&
            this.queries?.run(ReadDataValidationRulesQuery, undefined).find((entry) => entry.rule.id === ruleId);
          this.#dataValidationDialog?.openCreate(
            DataValidationKind.Dropdown, existing || undefined, undefined, () => this.sheetTextInput?.refocus()
          );
        },
        this.sheetTextInput,
        this.surfaces,
      );
    }
    const checkboxButton = root.querySelector<HTMLButtonElement>('[data-testid="toolbar-checkbox"]');
    if (checkboxButton && this.#commandBus?.has(InsertCheckboxesCommand) && this.queries?.has(ReadCheckboxRangeQuery)) {
      this.#checkboxController = this.#controls.createCheckboxController(
        this.#checkboxBindings,
        checkboxButton,
        this.#searCore.renderEngine.renderContext.getRoot(),
        this.platform,
        this.#commandBus,
        this.queries,
        () => this.#handleDataValidationSelection('Checkbox', true),
        this.surfaces,
      );
    }
    const eraser = root.querySelector<HTMLButtonElement>('[data-testid="toolbar-eraser"]');
    if (eraser && this.#commandBus?.has(ClearRangeStylesCommand) && this.queries?.has(GetSelection)) {
      this.#disposeClearStyle = this.#clearStyleBinding.bind(
        this.#clearStyleShortcut,
        eraser,
        this.#searCore.renderEngine.renderContext.getRoot(),
        this.platform,
        this.#commandBus,
        this.queries
      );
    }
    const brush = root.querySelector<HTMLButtonElement>('[data-testid="toolbar-brush"]');
    if (
      brush &&
      this.#commandBus?.has(StartFormatPainterCommand) &&
      this.queries &&
      this.observations?.has(FormatPainterObservation)
    ) {
      this.#disposeFormatPainter = this.#painterBinding.bind(
        this.#painterShortcut,
        brush,
        this.#searCore.renderEngine.renderContext.getRoot(),
        this.platform,
        this.#commandBus,
        this.queries,
        this.observations
      );
    }
  }

  /** Shows a transient toolbar toast message. */
  #showToast(message: string): void {
    if (this.#container) this.#notice.show(this.#container.ownerDocument, message);
  }

  /** Keeps the complete replica layout while enabling only official commands. */
  #wireCommandBackedControls(root: HTMLElement): void {
    const actions = this.#commandBus
      ? new Map<string, (event: MouseEvent) => void>([
          ['toolbar-undo', () => this.#runHistoryAction('undo')],
          ['toolbar-redo', () => this.#runHistoryAction('redo')],
          ['MergeCellButton', () => void this.#toggleMergeCells()],
          ['toolbar-copy', () => this.#actions.invoke('sheet.clipboard.copy')],
          ['toolbar-cut', () => this.#actions.invoke('sheet.clipboard.cut')],
          ['toolbar-paste', () => this.#actions.invoke('sheet.clipboard.paste')],
        ])
      : new Map<string, (event: MouseEvent) => void>();
    if (this.#commandBus?.has(SetRangeTextWrapCommand)) {
      actions.set('toolbar-wrap', () => {
        const selections = this.#getSelectionRanges();
        const anchor = selections[0]?.anchor;
        if (!anchor) return;
        const wrap = !(readSheetCellTextStyles(this.#searCore.getDataEngine())?.getItem(...anchor)?.wrap ?? false);
        this.#setTextWrap(wrap);
      });
    }
    if (this.#commandBus?.has(SetRangeTextIndentCommand)) {
      actions.set('toolbar-increase-indent', () => this.#setTextIndent('increase'));
      actions.set('toolbar-decrease-indent', () => this.#setTextIndent('decrease'));
    }
    if (this.#commandBus?.has(SetRangeAlignmentCommand)) {
      actions.set('toolbar-leftAlign', () => this.#setAlignment(SheetHorizontalAlignment.Left));
      actions.set('toolbar-centerAlign', () => this.#setAlignment(SheetHorizontalAlignment.Center));
      actions.set('toolbar-rightAlign', () => this.#setAlignment(SheetHorizontalAlignment.Right));
    }
    if (this.#commandBus?.has(SetRangeCellBorderCommand)) {
      actions.set('border-set', (event) => {
        if (!this.#commitEditBeforeToolbarAction()) return;
        const anchor = event.currentTarget;
        if (!(anchor instanceof HTMLElement)) return;
        const applyBorder = (preset: SheetBorderPreset, stroke: SheetBorderStroke): void => {
          const borders = this.#getVisibleRanges().map((range) => ({ ...range, preset, stroke }));
          if (borders.length) this.#commandBus?.run(SetRangeCellBorderCommand, { borders });
        };
        if (event.target instanceof Element && event.target.closest('.wd3-toolbar-split-left')) {
          this.#cellBorderMenu.applyCurrent(applyBorder);
        } else {
          this.#cellBorderMenu.open(anchor, applyBorder);
        }
      });
    }
    if (this.#commandBus?.has(SetRangeVerticalAlignmentCommand)) {
      actions.set('toolbar-alignTop', () => this.#setVerticalAlignment(SheetVerticalAlignment.Top));
      actions.set('toolbar-alignCenter', () => this.#setVerticalAlignment(SheetVerticalAlignment.Center));
      actions.set('toolbar-alignBottom', () => this.#setVerticalAlignment(SheetVerticalAlignment.Bottom));
    }
    if (this.#commandBus?.has(SetCellInlineStyleCommand.id) || this.#commandBus?.has(SetRangeCellTextStyleCommand)) {
      INLINE_STYLE_CONTROLS.filter((control) => control.kind === 'toggle').forEach(({ testId, styleKey }) => {
        actions.set(testId, () => this.#toggleEmbeddedInlineStyle(styleKey));
      });
    }
    if (this.#commandBus?.has(SetRangeCellFormatCommand.id)) {
      actions.set('toolbar-currencyFormat', () => this.#setCellFormat(CellFormats.currency('CNY', 'zh-CN')));
      actions.set('toolbar-percentFormat', () => this.#setCellFormat(CellFormats.percent));
    }
    if (this.#commandBus?.has(AdjustRangeCellFormatDecimalPlacesCommand.id)) {
      actions.set('toolbar-decimalPointPlus', () => this.#adjustCellFormatDecimalPlaces(1));
      actions.set('toolbar-decimalPointMinus', () => this.#adjustCellFormatDecimalPlaces(-1));
    }
    if (this.#commandBus?.has(SetSheetFreezeCommand.id) && this.#commandBus.has(SetSheetRowsFixedCommand.id)) {
      actions.set('toolbar-freeze', () => {
        const anchor = root.querySelector<HTMLElement>('[data-testid="toolbar-freeze"]');
        const selection = this.#getSelectionRange();
        if (!anchor || !this.#commandBus) return;
        if (!selection) {
          this.#showToast('Select cells first.');
          return;
        }
        this.#freezeMenu.open(
          anchor,
          {
            ...selection,
            sheetShape: [
              readSheetRowSizes(this.#searCore.getDataEngine())?.shape[1] ?? 0,
              readSheetColumnSizes(this.#searCore.getDataEngine())?.shape[1] ?? 0,
            ],
          },
          readSheetFreeze(this.#searCore.getDataEngine()),
          readSheetFixedRows(this.#searCore.getDataEngine()),
          this.#commandBus
        );
      });
    }
    if (
      this.#commandBus?.has(ReplaceSheetMatchCommand.id) &&
      this.#commandBus.has(ReplaceAllSheetMatchesCommand.id) &&
      this.queries?.has(FindSheetMatchPageQuery) &&
      this.queries.has(ReadSheetFindRevisionQuery)
    ) {
      actions.set(SheetToolbarControlId.FindReplace, () => {
        this.#openFindReplaceDialog();
      });
    }

    root.querySelectorAll<HTMLElement>('[data-testid]').forEach((element) => {
      const id = element.dataset['testid'];
      if (!id || id === 'ToolbarWrapper' || id.startsWith('ToolbarWrapper__')) return;
      // Selection controls retain the popover listener installed by the replica renderer.
      if (
        (id === SheetToolbarControlId.CellFill && this.#commandBus?.has(SetRangeCellFillCommand.id)) ||
        (id === 'toolbar-duplicate' &&
          this.#commandBus?.has(HighlightDuplicateRowsCommand.id) &&
          this.#commandBus?.has(DeleteDuplicateRowsCommand.id) &&
          this.#commandBus?.has(ClearDuplicateHighlightsCommand.id)) ||
        (id === 'toolbar-number-format' && this.#commandBus?.has(SetRangeCellFormatCommand.id)) ||
        (id === 'toolbar-more' && this.#commandBus?.has(ReplaceSheetMatchCommand.id)) ||
        (id === 'toolbar-sort' && this.#commandBus?.has(SortSheetRangeCommand.id)) ||
        (id === 'toolbar-filter' &&
          this.#commandBus?.has(CreateSheetFilterCommand.id) &&
          this.queries?.has(ReadSheetFilterQuery)) ||
        (id === 'toolbar-conditionalFormatting' &&
          this.#commandBus?.has(AddCellHighlightRuleCommand.id) &&
          this.queries?.has(ReadCellHighlightRulesQuery)) ||
        (id === 'toolbar-dv' &&
          this.#commandBus?.has(SetDataValidationRuleCommand.id) &&
          this.queries?.has(ReadDataValidationRulesQuery)) ||
        (this.#commandBus?.has(SetCellInlineStyleCommand.id) &&
          INLINE_STYLE_CONTROLS.some(
            (control) => (control.kind === 'value' || control.kind === 'palette') && control.testId === id
          ))
      ) {
        return;
      }
      const replacement = element.cloneNode(true) as HTMLElement;
      if (id === 'border-set') {
        replacement.title = 'Borders';
        replacement.setAttribute('aria-label', 'Borders');
      }
      element.replaceWith(replacement);
      const action = actions.get(id);
      if (!action || !(replacement instanceof HTMLButtonElement)) {
        replacement.classList.add('disabled');
        if (replacement instanceof HTMLButtonElement) replacement.disabled = true;
        return;
      }
      replacement.classList.remove('disabled');
      replacement.disabled = false;
      replacement.addEventListener('click', (event) => {
        event.stopPropagation();
        action(event);
      });
    });
  }

  #openFindReplaceDialog(): void {
    if (!this.#commitEditBeforeToolbarAction()) return;
    if (!this.#findReplaceDialog && this.#commandBus && this.queries) {
      this.#findReplaceDialog = this.#controls.createSheetFindReplaceDialog(
        this.#findOverlay,
        this.#commandBus,
        this.queries,
        () => this.#getSelectionRange(),
        this.platform,
        () => {
          if (this.sheetTextInput) this.sheetTextInput.refocus();
          else this.surfaces.focusSheetSurface(this.#searCore.renderEngine.renderContext.getRoot());
        },
        this.observations,
        () => this.#getSelectionRanges(),
        (match) => {
          const dataEngine = this.#searCore.getDataEngine();
          const rowSizes = readSheetRowSizes(dataEngine);
          const columnSizes = readSheetColumnSizes(dataEngine);
          const surface = this.#searCore.renderEngine.renderContext.getRoot();
          if (!rowSizes || !columnSizes || !(surface instanceof Element)) return null;
          const config = this.#searCore.configEngine.getDefaultConfig();
          const rect = getSheetRangePositionRect([match.row, match.column], [match.row, match.column], {
            rowSizes,
            columnSizes,
            offsetX: config.sheetOffsetX ?? 50,
            offsetY: config.sheetOffsetY ?? 24,
          });
          if (!rect) return null;
          const bounds = surface.getBoundingClientRect();
          const [width, height] = this.#searCore.renderEngine.scrollManager.getShape();
          const scroll = this.#searCore.renderEngine.scrollManager.getState();
          const freeze = readSheetFreeze(dataEngine);
          const scaleX = width ? bounds.width / width : 1;
          const scaleY = height ? bounds.height / height : 1;
          const left = bounds.left + (rect.x - (match.column < freeze.columns ? 0 : scroll.x)) * scaleX;
          const top = bounds.top + (rect.y - (match.row < freeze.rows ? 0 : scroll.y)) * scaleY;
          return { left, right: left + rect.width * scaleX, top, bottom: top + rect.height * scaleY };
        }
      );
    }
    this.#findReplaceDialog?.open();
  }

  protected closeFindReplaceDialog(): void {
    this.#findReplaceDialog?.destroy();
  }

  /** Applies a supported toolbar font choice to the active cell edit session. */
  #handleReplicaSelection(controlId: string | undefined, label: string, value?: string | null): void {
    if (!this.#commandBus) return;
    if (controlId === 'toolbar-more' && label === 'Find and replace') {
      this.#openFindReplaceDialog();
      return;
    }
    if (controlId === 'toolbar-number-format') {
      if (label === 'More number formats…') {
        this.#openCellNumberFormatDialog();
        return;
      }
      const format = this.#formats.resolve(label);
      if (format !== void 0) this.#setCellFormat(format);
      return;
    }
    if (controlId === SheetToolbarControlId.CellFill) {
      if (!this.#commandBus.has(SetRangeCellFillCommand.id)) return;
      const fill = value === null || value === 'transparent' ? null : (value as SheetCellFill);
      const fills = this.#getVisibleRanges().map((range) => ({ ...range, fill }));
      if (fills.length) this.#commandBus?.run(SetRangeCellFillCommand, { fills });
      return;
    }
    if (controlId === 'toolbar-duplicate') {
      this.#handleDuplicateSelection(label);
      return;
    }
    if (controlId === 'toolbar-sort') {
      this.#handleSortSelection(label);
      return;
    }
    if (controlId === 'toolbar-filter') {
      this.#handleFilterSelection(label);
      return;
    }
    if (controlId === 'toolbar-conditionalFormatting') {
      this.#handleCellHighlightSelection(label);
      return;
    }
    if (controlId === 'toolbar-dv') {
      this.#handleDataValidationSelection(label);
      return;
    }
    const attrs = controlId === 'font-color' ? { color: value ?? null } : createFontStyleUpdate(controlId, label);
    if (!attrs) return;
    if (!this.#commandBus.has(SetCellInlineStyleCommand.id) && !this.#commandBus.has(SetRangeCellTextStyleCommand)) {
      this.#showToast('Cell text editing is unavailable');
      return;
    }
    this.#setEmbeddedInlineStyle(attrs);
  }

  #handleCellHighlightSelection(label: string): void {
    if (!this.#commandBus || !this.queries) return;
    const presets: Readonly<Record<string, CellHighlightCondition>> = {
      'Cell value': { kind: CellHighlightKind.Value },
      'Specific text': { kind: CellHighlightKind.Text },
      Duplicates: { kind: CellHighlightKind.Duplicate },
      'Unique values': { kind: CellHighlightKind.Unique },
      Blanks: { kind: CellHighlightKind.Empty },
      Nonblanks: { kind: CellHighlightKind.NotEmpty },
      Errors: { kind: CellHighlightKind.Error },
      'No errors': { kind: CellHighlightKind.NotError },
      'Top 10 items': { kind: CellHighlightKind.Top, count: 10 },
      'Top 10%': { kind: CellHighlightKind.Top, count: 10, percent: true },
      'Bottom 10 items': { kind: CellHighlightKind.Bottom, count: 10 },
      'Bottom 10%': { kind: CellHighlightKind.Bottom, count: 10, percent: true },
      'Above average': { kind: CellHighlightKind.AboveAverage },
      'Below average': { kind: CellHighlightKind.BelowAverage },
    };
    if (label === 'Clear rules from selected cells') {
      const range = this.#getSelectionRange();
      if (range) this.clearConditionalRules(range);
      return;
    }
    if (label === 'Clear rules from entire sheet') {
      this.clearConditionalRules();
      return;
    }
    if (
      label !== 'View existing rules' &&
      (label === 'New rule' || presets[label]) &&
      this.#getSelectionRanges().length === 0
    ) {
      this.#showToast('Select cells first.');
      return;
    }
    this.#cellHighlightDialog ??= this.#controls.createCellHighlightDialog(
      this.#sharedCellHighlight,
      this.#commandBus,
      this.queries,
      () => this.#getSelectionRange(),
      () => this.#getSelectionRanges(),
      (scope, bounds, render) => this.getAdditionalConditionalRules(scope, bounds, render)
    );
    if (label === 'View existing rules') this.#cellHighlightDialog.openManage();
    else if (label === 'New rule' || presets[label]) this.#cellHighlightDialog.openCreate(presets[label]);
  }

  protected clearConditionalRules(range?: SheetRangeInput): void {
    this.#commandBus?.run(ClearCellHighlightRulesCommand, range ? { range } : {});
  }

  protected getAdditionalConditionalRules(
    _scope: 'selection' | 'sheet',
    _bounds: ConditionalRuleBounds | null,
    _render: () => void
  ): ConditionalRuleRow<HTMLElement>[] {
    return [];
  }

  #handleDataValidationSelection(label: string, editCheckbox = false): void {
    if (!this.#commandBus || !this.queries) return;
    this.#dataValidationDialog ??= this.#controls.createDataValidationDialog(
      this.#sharedDataValidation,
      this.#commandBus,
      this.queries,
      () => this.#getSelectionRange(),
      this.platform,
      () => this.#getSelectionRanges(),
      (kind) => this.#canEvaluateDataValidationKind(kind),
      this.surfaces,
    );
    if (label === 'View all rules') {
      this.#dataValidationDialog.openManage();
      return;
    }
    const kind = (Object.entries(dataValidationKindLabels) as [DataValidationKind, string][]).find(
      ([, title]) => title === label
    )?.[0];
    if (label === 'Custom' || kind) {
      const ranges = this.#getSelectionRanges();
      if (ranges.length === 0) {
        this.#showToast('Select cells first.');
        return;
      }
      if (editCheckbox && ranges.length === 1 && this.queries.has(ReadDataValidationRulesQuery)) {
        const { anchor, focus } = ranges[0]!;
        const existing = this.queries.run(ReadDataValidationRulesQuery, undefined).find(({ row, column, rule }) =>
          rule.condition.kind === DataValidationKind.Checkbox &&
          row === anchor[0] && column === anchor[1] && rule.endRow === focus[0] && rule.endColumn === focus[1]);
        if (existing) {
          this.#dataValidationDialog.openCreate(DataValidationKind.Checkbox, existing);
          return;
        }
      }
      this.#dataValidationDialog.openCreate(kind ?? DataValidationKind.Dropdown);
    }
  }

  #canEvaluateDataValidationKind(kind: DataValidationKind): boolean {
    return (
      !this.queries?.has(CanEvaluateDataValidationKindQuery) ||
      this.queries.run(CanEvaluateDataValidationKindQuery, kind)
    );
  }

  #canEvaluateDataValidationLabel(label: string): boolean {
    const kind = (Object.entries(dataValidationKindLabels) as [DataValidationKind, string][]).find(
      ([, title]) => title === label
    )?.[0];
    return !kind || this.#canEvaluateDataValidationKind(kind);
  }

  #rejectMultipleRanges(operation: string): boolean {
    if (this.#getSelectionRanges().length <= 1) return false;
    this.#showToast(operation + ' noncontiguous selections is not supported.');
    return true;
  }

  #handleSortSelection(label: string): void {
    if (!this.#commandBus?.has(SortSheetRangeCommand.id)) return;
    if (this.#getSelectionRanges().length > 1) {
      this.#showToast('Sorting noncontiguous selections is not supported. Select a contiguous range.');
      return;
    }
    const selection = this.#getSelectionRange();
    if (!selection) return;
    if (!this.#commitEditBeforeToolbarAction()) return;
    const isTable = label === 'Sort sheet ascending' || label === 'Sort sheet descending';
    const range = isTable
      ? this.#getAdjacentDataRange(selection.anchor)
      : {
          start: [
            Math.min(selection.anchor[0], selection.focus[0]),
            Math.min(selection.anchor[1], selection.focus[1]),
          ] as [number, number],
          end: [
            Math.max(selection.anchor[0], selection.focus[0]),
            Math.max(selection.anchor[1], selection.focus[1]),
          ] as [number, number],
        };
    if (!range) return;
    const visibility = readSheetRowVisibility(this.#searCore.getDataEngine());
    if (!isTable && visibility?.active) {
      for (let row = range.start[0]; row <= range.end[0]; row++) {
        if (visibility.isRowFiltered(row)) {
          this.#showToast('Cannot sort a selection containing filtered rows. Show all rows first.');
          return;
        }
      }
    }
    if (label === 'Custom sort') {
      this.#sheetSortDialog ??= this.#controls.createSheetSortDialog(this.#sharedSheetSort, this.#commandBus, () => this.sheetTextInput?.startListener());
      const cells = this.queries?.has(ReadSheetCellDataQuery) ? this.queries.run(ReadSheetCellDataQuery, void 0) : null;
      const headerNames = Array.from({ length: range.end[1] - range.start[1] + 1 }, (_, index) => {
        const value = cells?.getItem(range.start[0], range.start[1] + index)?.value;
        return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
      });
      this.#sheetSortDialog.open(range, selection.anchor[1], headerNames);
      return;
    }
    if (
      ![
        'Sort sheet ascending',
        'Sort sheet descending',
        'Sort selection ascending',
        'Sort selection descending',
      ].includes(label)
    )
      return;
    const direction = label.endsWith('descending') ? SheetSortDirection.Descending : SheetSortDirection.Ascending;
    const column = Math.max(range.start[1], Math.min(selection.anchor[1], range.end[1]));
    try {
      const sheetData = isTable ? readSheetDataMatrix(this.#searCore.getDataEngine()) : null;
      this.#commandBus.run(SortSheetRangeCommand, {
        range,
        keys: [{ column, direction }],
        firstRowIsHeader: isTable && sheetData ? inferSheetSortHeader(sheetData, range) : false,
      });
    } catch (error) {
      this.#showToast(error instanceof Error ? error.message : 'Sort failed');
    }
  }

  #handleFilterSelection(label: string): void {
    if (
      !this.#commandBus ||
      !this.queries ||
      !this.#commandBus.has(CreateSheetFilterCommand.id) ||
      !this.queries.has(ReadSheetFilterQuery)
    )
      return;
    if (!this.#commitEditBeforeToolbarAction()) return;
    if (label === 'Clear filter' || label === 'Cancel filter') {
      this.#commandBus.run(ClearSheetFilterCommand, void 0);
      this.#sheetFilterDialog?.destroy();
      return;
    }
    if (label === 'Reapply filter') {
      this.#commandBus.run(ReapplySheetFilterCommand, void 0);
      return;
    }
    const selection = this.#getSelectionRange();
    if (!selection) return;
    if (label === 'Create filter' || label === 'Filter view' || label === 'New filter view') {
      const range = this.#getFilterRange(selection);
      if (!range) return;
      const command =
        label === 'Filter view' || label === 'New filter view'
          ? CreateSheetFilterViewCommand
          : CreateSheetFilterCommand;
      this.#commandBus.run(command, {
        range,
        firstRowIsHeader: range.start[0] < range.end[0],
      });
    }
    if (!this.#commandBus.has(SetSheetColumnFilterCommand.id)) return;
    this.#sheetFilterDialog ??= this.#controls.createSheetFilterDialog(this.#sharedSheetFilter, this.#commandBus, this.queries, this.platform);
    this.#sheetFilterDialog.open(selection.anchor[1]);
  }

  #toggleSheetFilter(): void {
    if (!this.#commandBus || !this.queries) return;
    if (this.queries.run(ReadSheetFilterQuery, void 0)) {
      this.#commandBus.run(ClearSheetFilterCommand, void 0);
      this.#sheetFilterDialog?.destroy();
      return;
    }
    const selection = this.#getSelectionRange();
    const range = selection && this.#getFilterRange(selection);
    if (range)
      this.#commandBus.run(CreateSheetFilterCommand, {
        range,
        firstRowIsHeader: range.start[0] < range.end[0],
      });
  }

  #getFilterRange(selection: SheetRangeInput): { start: [number, number]; end: [number, number] } | null {
    const selectedRange = {
      start: [Math.min(selection.anchor[0], selection.focus[0]), Math.min(selection.anchor[1], selection.focus[1])] as [
        number,
        number
      ],
      end: [Math.max(selection.anchor[0], selection.focus[0]), Math.max(selection.anchor[1], selection.focus[1])] as [
        number,
        number
      ],
    };
    return selectedRange.start[0] === selectedRange.end[0] && selectedRange.start[1] === selectedRange.end[1]
      ? this.#getAdjacentDataRange(selection.anchor)
      : selectedRange;
  }

  #getAdjacentDataRange(anchor: readonly [number, number]): { start: [number, number]; end: [number, number] } | null {
    const data = readSheetDataMatrix(this.#searCore.getDataEngine());
    return data ? inferAdjacentDataRange(data, anchor) : null;
  }

  /** Applies an inline style to the active embedded rich-text cell editor. */
  #setEmbeddedInlineStyle(attrs: Readonly<Record<string, unknown>>): void {
    if (!this.#commandBus) return;
    if (!this.#isCellEditing() && this.#commandBus.has(SetRangeCellTextStyleCommand)) {
      const styles = this.#getVisibleRanges().map((range) => ({ ...range, attrs }));
      if (styles.length) this.#commandBus.run(SetRangeCellTextStyleCommand, { styles });
      return;
    }
    if (!this.#commandBus.has(SetCellInlineStyleCommand.id)) {
      this.#showToast('Cell text editing is unavailable');
      return;
    }
    this.#commandBus.run(SetCellInlineStyleCommand, { attrs });
  }

  #toggleEmbeddedInlineStyle(styleKey: string): void {
    const status = this.#inlineStyleState?.[styleKey];
    if (!status?.enabled) return;
    this.#setEmbeddedInlineStyle({ [styleKey]: !status.active });
  }

  #bindInlineStyleObservation(): void {
    this.#disposeInlineStyleObservation?.();
    this.#disposeInlineStyleObservation = null;
    this.#inlineStyleState = null;
    if (!this.#embeddedEditor.observations.has(SheetEmbeddedInlineStyleObservation)) {
      this.#refreshInlineStyleState();
      return;
    }
    this.#disposeInlineStyleObservation = this.#embeddedEditor.observations.subscribe(
      SheetEmbeddedInlineStyleObservation,
      (state) => {
        this.#inlineStyleState = state;
        this.#refreshInlineStyleState();
      }
    );
  }

  #isCellEditing(): boolean {
    return this.queries?.has(IsCellEditingQuery) !== true || this.queries.run(IsCellEditingQuery, void 0);
  }

  #refreshInlineStyleState(): void {
    if (this.#isCellEditing()) {
      this.#applyInlineStyleState(this.#inlineStyleState ?? DISABLED_INLINE_STYLE_STATE);
      return;
    }
    const state = this.#readGridInlineStyleState();
    this.#inlineStyleState = state;
    this.#applyInlineStyleState(state);
  }

  #readGridInlineStyleState(): InlineStyleState {
    if (
      !this.#commandBus?.has(SetRangeCellTextStyleCommand) ||
      !this.queries?.has(ReadSheetCellDataQuery) ||
      !this.#embeddedEditor.formatting
    )
      return DISABLED_INLINE_STYLE_STATE;
    const range = this.#getSelectionRange();
    if (!range) return DISABLED_INLINE_STYLE_STATE;
    const cell = this.queries.run(ReadSheetCellDataQuery, void 0).getItem(...range.anchor);
    let values: Readonly<Record<string, unknown>>;
    if (cell?.type === CellType.String || cell?.type === CellType.RichText) {
      const doc = typeof cell.value === 'string' ? stringToRichDoc(cell.value) : Array.isArray(cell.value) ? cell.value : null;
      if (!doc) return DISABLED_INLINE_STYLE_STATE;
      const typography = this.queries.has(ReadSheetCellTextStyleQuery)
        ? this.queries.run(ReadSheetCellTextStyleQuery, undefined).getItem(...range.anchor) : null;
      values = { ...typography, ...this.#embeddedEditor.formatting.capture(doc) };
    } else {
      if (!this.queries.has(ReadSheetCellTextStyleQuery)) return DISABLED_INLINE_STYLE_STATE;
      values = { ...this.queries.run(ReadSheetCellTextStyleQuery, undefined).getItem(...range.anchor) };
    }
    return Object.fromEntries(
      INLINE_STYLE_CONTROLS.map(({ styleKey }) => [
        styleKey,
        {
          enabled: true,
          active: values[styleKey] === true,
          value: values[styleKey] ?? null,
        },
      ])
    );
  }

  #applyInlineStyleState(state: InlineStyleState): void {
    INLINE_STYLE_CONTROLS.forEach((control) => {
      const status = state[control.styleKey] ?? DISABLED_INLINE_STYLE_STATUS;
      if (control.kind === 'value') {
        this.#updateInlineStyleValue(control, status);
        return;
      }
      if (control.kind === 'palette') {
        this.#updateInlineStylePalette(control.testId, status);
        return;
      }
      this.#updateInlineStyleButton(control.testId, status);
    });
  }

  #updateInlineStyleValue(
    control: Extract<SheetInlineStyleControl, { readonly kind: 'value' }>,
    status: InlineStyleState[string]
  ): void {
    const select = this.#toolbarRoot?.querySelector<HTMLButtonElement>(`[data-testid="${control.testId}"]`);
    if (!select) return;
    const enabled =
      (this.#commandBus?.has(SetCellInlineStyleCommand.id) === true ||
        this.#commandBus?.has(SetRangeCellTextStyleCommand) === true) &&
      status.enabled;
    select.disabled = !enabled;
    select.classList.toggle('disabled', !enabled);
    const value = select.querySelector<HTMLElement>('.wd3-select-normal-value, .wd3-select-input-value');
    if (value) value.textContent = status.value === null ? control.emptyValueLabel : String(status.value);
  }

  #updateInlineStyleButton(testId: string, status: InlineStyleState[string]): void {
    const button = this.#toolbarRoot?.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    if (!button) return;
    const enabled =
      (this.#commandBus?.has(SetCellInlineStyleCommand.id) === true ||
        this.#commandBus?.has(SetRangeCellTextStyleCommand) === true) &&
      status.enabled;
    button.disabled = !enabled;
    button.classList.toggle('disabled', !enabled);
    button.classList.toggle('wd3-toolbar-item-active', enabled && status.active);
    button.setAttribute('aria-pressed', String(enabled && status.active));
  }

  #updateInlineStylePalette(testId: string, status: InlineStyleState[string]): void {
    const button = this.#toolbarRoot?.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    if (!button) return;
    const enabled =
      (this.#commandBus?.has(SetCellInlineStyleCommand.id) === true ||
        this.#commandBus?.has(SetRangeCellTextStyleCommand) === true) &&
      status.enabled;
    button.disabled = !enabled;
    button.classList.toggle('disabled', !enabled);
    button.classList.toggle('wd3-toolbar-item-active', enabled && status.value !== null);
    button.dataset['value'] = typeof status.value === 'string' ? status.value : '';
  }

  #bindHistoryStatus(): void {
    this.#disposeHistoryStatus?.();
    this.#disposeHistoryStatus = null;
    this.#disposeEditHistoryStatus?.();
    this.#disposeEditHistoryStatus = null;
    if (this.#embeddedEditor.observations.has(SheetEmbeddedEditHistoryObservation)) {
      this.#editHistoryState = this.#embeddedEditor.observations.getSnapshot(SheetEmbeddedEditHistoryObservation);
      this.#disposeEditHistoryStatus = this.#embeddedEditor.observations.subscribe(
        SheetEmbeddedEditHistoryObservation,
        (state) => {
          this.#editHistoryState = state;
          this.#updateHistoryControls(this.#history?.getStatus() ?? { canUndo: false, canRedo: false });
        }
      );
    }
    this.#updateHistoryControls(this.#history?.getStatus() ?? { canUndo: false, canRedo: false });
    if (this.#history) this.#disposeHistoryStatus = this.#history.subscribe(this.#updateHistoryControls.bind(this));
  }

  #runHistoryAction(action: 'undo' | 'redo'): void {
    if (this.#editHistoryState?.editing) {
      if (this.#commandBus?.has(HandleDocumentInputCommand)) {
        this.#commandBus.run(HandleDocumentInputCommand, {
          kind: 'keyDown',
          key: 'z',
          metaKey: true,
          shiftKey: action === 'redo',
        });
      }
      return;
    }
    this.#actions.invoke('history.' + action);
  }

  #bindCellFormatStatus(): void {
    this.#disposeCellFormatStatus?.();
    this.#disposeCellFormatStatus = null;
    this.#refreshCellFormatStatus();
    this.#refreshAlignmentStatus();
    if (!this.#commandBus) return;
    this.#disposeCellFormatStatus = this.#commandBus.subscribe((event) => {
      if (event.phase === CommandExecutionPhase.Completed) {
        this.#refreshCellFormatStatus();
        this.#refreshAlignmentStatus();
        if (!this.#isCellEditing()) this.#refreshInlineStyleState();
      }
    });
  }

  #refreshAlignmentStatus(): void {
    const ranges = this.#getSelectionRanges();
    const dataEngine = this.#searCore.getDataEngine();
    const horizontal = readSheetCellAlignments(dataEngine);
    const vertical = readSheetCellVerticalAlignments(dataEngine);
    const horizontalValue =
      horizontal && this.#commandBus?.has(SetRangeAlignmentCommand)
        ? readUniformAlignment(horizontal, ranges, SheetHorizontalAlignment.Left)
        : null;
    const verticalValue =
      vertical && this.#commandBus?.has(SetRangeVerticalAlignmentCommand)
        ? readUniformAlignment(vertical, ranges, SheetVerticalAlignment.Center)
        : null;
    for (const [testId, value] of [
      ['toolbar-leftAlign', SheetHorizontalAlignment.Left],
      ['toolbar-centerAlign', SheetHorizontalAlignment.Center],
      ['toolbar-rightAlign', SheetHorizontalAlignment.Right],
    ] as const)
      this.#updateAlignmentButton(testId, horizontalValue === value);
    for (const [testId, value] of [
      ['toolbar-alignTop', SheetVerticalAlignment.Top],
      ['toolbar-alignCenter', SheetVerticalAlignment.Center],
      ['toolbar-alignBottom', SheetVerticalAlignment.Bottom],
    ] as const)
      this.#updateAlignmentButton(testId, verticalValue === value);
  }

  #updateAlignmentButton(testId: string, selected: boolean): void {
    const button = this.#toolbarRoot?.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    if (!button) return;
    button.classList.toggle('wd3-toolbar-item-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }

  #refreshCellFormatStatus(): void {
    const control = this.#toolbarRoot?.querySelector<HTMLButtonElement>('[data-testid="toolbar-number-format"]');
    if (!control) return;
    const enabled =
      this.#commandBus?.has(SetRangeCellFormatCommand.id) === true &&
      this.queries?.has(ReadSheetCellFormatQuery) === true;
    control.disabled = !enabled;
    control.classList.toggle('disabled', !enabled);
    if (!enabled) return;
    const range = this.#getSelectionRange();
    if (!range) return;
    const format =
      this.queries!.run(ReadSheetCellFormatQuery, void 0).getItem(range.anchor[0], range.anchor[1]) ??
      this.#formulaResults?.getFormulaResultFormat?.(range.anchor[0], range.anchor[1]) ??
      null;
    const value = control.querySelector<HTMLElement>('.wd3-select-normal-value');
    if (value) value.textContent = this.#formats.describe(format);
  }

  #updateHistoryControls(status: SheetHistoryStatus): void {
    const editing = this.#editHistoryState?.editing === true;
    const available = this.#commandBus?.has(HandleDocumentInputCommand) === true;
    this.#setHistoryControlEnabled(
      'toolbar-undo',
      editing ? available && this.#editHistoryState!.canUndo : status.canUndo
    );
    this.#setHistoryControlEnabled(
      'toolbar-redo',
      editing ? available && this.#editHistoryState!.canRedo : status.canRedo
    );
  }

  #setHistoryControlEnabled(testId: string, enabled: boolean): void {
    const button = this.#toolbarRoot?.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    if (!button) return;
    button.disabled = !enabled;
    button.classList.toggle('disabled', !enabled);
  }

  #getSelectionRange(): { anchor: [number, number]; focus: [number, number] } | null {
    const range = this.queries
      ? this.queries.run(GetSelection, void 0)
      : (() => {
          const selection = this.#searCore
            .getDataEngine()
            .getDataType<[RectRange, RectRange]>(SheetSelectionPlugin.pluginKey);
          if (!selection) return null;
          const anchor = selection[1].getPoint(0);
          const focus = selection[1].getPoint(1);
          return focus[0] < 0 ? null : { start: anchor, end: focus };
        })();
    if (!range) return null;
    return { anchor: [...range.start], focus: [...range.end] };
  }

  #getVisibleRanges() {
    return visibleSelectionRanges(this.#getSelectionRanges(), readSheetRowVisibility(this.#searCore.getDataEngine()));
  }

  #getSelectionRanges(): { anchor: [number, number]; focus: [number, number] }[] {
    if (this.queries?.has(GetSelections))
      return this.queries.run(GetSelections, void 0).map((range) => ({
        anchor: [...range.start],
        focus: [...range.end],
      }));
    const current = this.#getSelectionRange();
    return current ? [current] : [];
  }

  #refreshFillPalette(): void {
    const anchor = this.#toolbarRoot?.querySelector('[data-testid="' + SheetToolbarControlId.CellFill + '"]');
    const layer = anchor?.getAttribute('aria-controls');
    const palette = layer && anchor?.ownerDocument.getElementById(layer)
      ?.querySelector<HTMLElement>('[data-testid="toolbar-popover-fillColor"]');
    const fills = readSheetCellFills(this.#searCore.getDataEngine());
    const ranges = this.#getSelectionRanges();
    if (!palette || !fills || ranges.length === 0) return;

    let cells = 0;
    let filled = 0;
    let value: SheetCellFill | null = null;
    let mixed = false;
    for (const range of ranges) {
      const startRow = Math.min(range.anchor[0], range.focus[0]);
      const endRow = Math.max(range.anchor[0], range.focus[0]);
      const startColumn = Math.min(range.anchor[1], range.focus[1]);
      const endColumn = Math.max(range.anchor[1], range.focus[1]);
      cells += (endRow - startRow + 1) * (endColumn - startColumn + 1);
      fills.forEachStored((fill, row, column) => {
        if (row < startRow || row > endRow || column < startColumn || column > endColumn || fill === null) return;
        filled += 1;
        if (value !== null && value.toLowerCase() !== fill.toLowerCase()) mixed = true;
        value = fill;
      });
    }
    mixed ||= filled > 0 && filled < cells;
    const heading = palette.querySelector<HTMLElement>('.sear-toolbar-color-title');
    if (heading) heading.textContent = mixed ? 'Fill color (mixed)' : 'Fill color';
    palette.querySelectorAll<HTMLButtonElement>('.sear-toolbar-color-swatch').forEach((swatch) => {
      const color = swatch.dataset['colorValue'];
      const selected =
        !mixed && (value === null ? color === 'transparent' : color?.toLowerCase() === value.toLowerCase());
      swatch.classList.toggle('sear-toolbar-color-swatch-selected', selected);
      swatch.setAttribute('aria-pressed', String(selected));
    });
  }

  #getDuplicateHighlightRange(): { anchor: [number, number]; focus: [number, number] } | null {
    return this.#getSelectionRange();
  }

  #openSheetContextMenu(surface: Element, event: MouseEvent): void {
    if (!this.#commandBus?.has(SelectRangeCommand)) return;
    const rows = readSheetRowSizes(this.#searCore.getDataEngine());
    const columns = readSheetColumnSizes(this.#searCore.getDataEngine());
    if (!rows || !columns || !rows.shape[1] || !columns.shape[1]) return;
    const rect = surface.getBoundingClientRect();
    const { x, y, target: hit } = createSheetPointerPosition(
      this.#searCore, event.clientX - rect.left, event.clientY - rect.top,
    );
    const config = this.#searCore.configEngine.getDefaultConfig();
    const headerX = config.sheetOffsetX ?? 50;
    const headerY = config.sheetOffsetY ?? 24;
    if (x < 0 || y < 0 || (x < headerX && y < headerY)) return;
    const scroll = this.#searCore.renderEngine.scrollManager.getState();
    const isColumnHeader = y < headerY;
    const isRowHeader = x < headerX;
    const hitRow = hit?.startRowIndex;
    const row = isColumnHeader
      ? 0
      : Math.max(
          0,
          Math.min(
            rows.shape[1] - 1,
            Number.isSafeInteger(hitRow)
              ? Number(hitRow)
              : rows.getRightBoundaryColIndexByDimension(scroll.y + y - headerY)
          )
        );
    const hitCol = hit?.startColIndex;
    const col = isRowHeader
      ? 0
      : Math.max(
          0,
          Math.min(
            columns.shape[1] - 1,
            Number.isSafeInteger(hitCol)
              ? Number(hitCol)
              : columns.getRightBoundaryColIndexByDimension(scroll.x + x - headerX)
          )
        );
    const existing =
      this.#contextMenuPriorSelection === undefined ? this.#getSelectionRange() : this.#contextMenuPriorSelection;
    this.#contextMenuPriorSelection = undefined;
    const withinSelection =
      existing &&
      row >= existing.anchor[0] &&
      row <= existing.focus[0] &&
      (isColumnHeader
        ? existing.anchor[0] === 0 &&
          existing.focus[0] === rows.shape[1] - 1 &&
          col >= existing.anchor[1] &&
          col <= existing.focus[1]
        : isRowHeader
        ? existing.anchor[1] === 0 && existing.focus[1] === columns.shape[1] - 1
        : col >= existing.anchor[1] && col <= existing.focus[1]);
    const anchor: [number, number] = withinSelection ? existing.anchor : [row, col];
    const focus: [number, number] = withinSelection
      ? existing.focus
      : [isColumnHeader ? rows.shape[1] - 1 : row, isRowHeader ? columns.shape[1] - 1 : col];
    event.preventDefault();
    if (!this.#commitEditBeforeToolbarAction()) return;
    if (!withinSelection) this.#commandBus.run(SelectRangeCommand, { anchor, focus });
    const actions: SheetContextAction[] = [];
    for (const [id, command] of [
      ['copy', CopyRangeCommand], ['cut', CutRangeCommand], ['paste', PasteRangeCommand],
    ] as const) {
      if (!this.#commandBus.has(command)) continue;
      const descriptor = this.#actions.read('sheet.clipboard.' + id);
      if (descriptor) actions.push({ descriptor, run: () => this.#actions.invoke(descriptor.key) });
    }
    if (this.#commandBus.has(ClearRangeContentsCommand))
      actions.push({
        label: 'sheet.menu.clear',
        run: () => {
          if (this.#getSelectionRanges().length > 1 && this.#commandBus?.has(ClearSelectedContentsCommand))
            this.#commandBus.run(ClearSelectedContentsCommand, undefined);
          else this.#commandBus?.run(ClearRangeContentsCommand, { anchor, focus });
        },
      });
    if (isRowHeader) {
      const selection = { index: anchor[0], count: focus[0] - anchor[0] + 1 };
      if (this.#commandBus.has(HideSheetRowsCommand))
        actions.push({ label: 'sheet.menu.hideRows', run: () => this.#commandBus?.run(HideSheetRowsCommand, selection) });
      if (
        this.#commandBus.has(UnhideSheetRowsCommand) &&
        rows.someStoredInRange(0, anchor[0], 0, focus[0], (size) => size === 0)
      ) {
        actions.push({ label: 'sheet.menu.unhideRows', run: () => this.#commandBus?.run(UnhideSheetRowsCommand, selection) });
      }
      if (this.#commandBus.has(InsertRowCommand))
        actions.push({
          label: 'sheet.menu.insertRows',
          run: () => this.#commandBus?.run(InsertRowCommand, { index: anchor[0], count: focus[0] - anchor[0] + 1 }),
        });
      if (this.#commandBus.has(DeleteRowCommand))
        actions.push({
          label: 'sheet.menu.deleteRows',
          run: () => this.#commandBus?.run(DeleteRowCommand, { index: anchor[0], count: focus[0] - anchor[0] + 1 }),
        });
    } else if (isColumnHeader) {
      const selection = { index: anchor[1], count: focus[1] - anchor[1] + 1 };
      if (this.#commandBus.has(HideSheetColumnsCommand))
        actions.push({ label: 'sheet.menu.hideColumns', run: () => this.#commandBus?.run(HideSheetColumnsCommand, selection) });
      if (
        this.#commandBus.has(UnhideSheetColumnsCommand) &&
        columns.someStoredInRange(0, anchor[1], 0, focus[1], (size) => size === 0)
      ) {
        actions.push({ label: 'sheet.menu.unhideColumns', run: () => this.#commandBus?.run(UnhideSheetColumnsCommand, selection) });
      }
      if (this.#commandBus.has(InsertColumnCommand))
        actions.push({
          label: 'sheet.menu.insertColumns',
          run: () => this.#commandBus?.run(InsertColumnCommand, { index: anchor[1], count: focus[1] - anchor[1] + 1 }),
        });
      if (this.#commandBus.has(DeleteColumnCommand))
        actions.push({
          label: 'sheet.menu.deleteColumns',
          run: () => this.#commandBus?.run(DeleteColumnCommand, { index: anchor[1], count: focus[1] - anchor[1] + 1 }),
        });
    } else if (this.#commandBus.has(SetRangeCellFormatCommand)) {
      actions.push({ label: 'sheet.menu.format', run: () => this.#openCellFormatDialog() });
    }
    this.#contextMenu.open(event.clientX, event.clientY, actions);
  }

  #onPasteError(error: unknown): void {
    if (!this.#container) return;
    if (error instanceof SheetClipboardError && error.code === SheetClipboardErrorCode.TargetOutOfBounds) {
      const { target, columnCount, columnLimit } = error.details;
      const exceedsColumns =
        Array.isArray(target) &&
        typeof target[1] === 'number' &&
        typeof columnCount === 'number' &&
        typeof columnLimit === 'number' &&
        target[1] + columnCount > columnLimit;
      this.#showToast(
        exceedsColumns ? 'Paste range exceeds the sheet column limit.' : 'Paste range exceeds the sheet bounds.'
      );
    } else if (
      error instanceof SheetClipboardError &&
      error.code === SheetClipboardErrorCode.TargetIntersectsMergedCells
    ) {
      this.#showToast('Paste range includes merged cells; hidden content was not written.');
    } else if (error instanceof SheetClipboardError && error.code === SheetClipboardErrorCode.InputRejected) {
      this.#showToast(error.message);
    }
    this.platform.warn('Toolbar clipboard paste failed.', error);
  }

  #setAlignment(alignment: SheetHorizontalAlignment): void {
    if (!this.#commandBus) return;
    const alignments = this.#getVisibleRanges().map((range) => ({ ...range, alignment }));
    if (alignments.length) this.#commandBus.run(SetRangeAlignmentCommand, { alignments });
  }

  #setVerticalAlignment(verticalAlignment: SheetVerticalAlignment): void {
    if (!this.#commandBus) return;
    const alignments = this.#getVisibleRanges().map((range) => ({ ...range, verticalAlignment }));
    if (alignments.length) this.#commandBus?.run(SetRangeVerticalAlignmentCommand, { alignments });
  }

  #setCellFormat(format: CellFormat | null): void {
    if (!this.#commandBus?.has(SetRangeCellFormatCommand.id)) return;
    if (!this.#commitEditBeforeToolbarAction()) return;
    const formats = this.#getVisibleRanges().map((range) => ({ ...range, format }));
    if (formats.length) this.#commandBus.run(SetRangeCellFormatCommand, { formats });
  }

  #adjustCellFormatDecimalPlaces(delta: number): void {
    if (!this.#commandBus?.has(AdjustRangeCellFormatDecimalPlacesCommand.id)) return;
    if (!this.#commitEditBeforeToolbarAction()) return;
    const adjustments = this.#getVisibleRanges().map((range) => ({ ...range, delta }));
    if (adjustments.length) this.#commandBus?.run(AdjustRangeCellFormatDecimalPlacesCommand, { adjustments, overlap: 'once' });
  }

  #commitEditBeforeToolbarAction(): boolean {
    if (!this.queries?.has(IsCellEditingQuery) || !this.queries.run(IsCellEditingQuery, void 0)) return true;
    if (!this.#commandBus?.has(CommitCellEditCommand)) return false;
    this.#commandBus.run(CommitCellEditCommand, void 0);
    return !this.queries.run(IsCellEditingQuery, void 0);
  }

  #handleDuplicateSelection(label: string): void {
    if (!this.#commandBus) return;
    if (label === 'Highlight duplicates' && this.#commandBus.has(HighlightDuplicateRowsCommand.id)) {
      const range = this.#getDuplicateHighlightRange();
      if (!range) return;
      this.#commandBus.run(HighlightDuplicateRowsCommand, { ...range, highlight: '#ffe8e6' });
      return;
    }
    if (label === 'Clear duplicate highlighting' && this.#commandBus.has(ClearDuplicateHighlightsCommand.id)) {
      const range = this.#getDuplicateHighlightRange();
      if (!range) return;
      this.#commandBus.run(ClearDuplicateHighlightsCommand, range);
      return;
    }
    if (label === 'Remove duplicates' && this.#commandBus.has(DeleteDuplicateRowsCommand.id)) {
      if (this.#rejectMultipleRanges('Removing duplicates from')) return;
      const range = this.#getSelectionRange();
      if (!range) return;
      const { anchor, focus } = range;
      const results = this.#formulaResults;
      let containsSpill = false;
      results?.forEachFormulaResultInRange?.(
        Math.min(anchor[0], focus[0]), Math.min(anchor[1], focus[1]),
        Math.max(anchor[0], focus[0]), Math.max(anchor[1], focus[1]),
        (row, column) => {
          if (results.getSpillAnchor?.(row, column) || Array.isArray(results.getFormulaResult(row, column))) {
            containsSpill = true;
          }
        },
      );
      if (containsSpill) {
        this.#showToast('Cannot remove duplicates from spilled array results. Convert them to values first.');
        return;
      }
      this.#openDeleteDuplicatesDialog(range);
    }
  }

  #openDeleteDuplicatesDialog(range: { anchor: [number, number]; focus: [number, number] }): void {
    this.#duplicateDialog.close();
    const startRow = Math.min(range.anchor[0], range.focus[0]);
    const endRow = Math.max(range.anchor[0], range.focus[0]);
    const startColumn = Math.min(range.anchor[1], range.focus[1]);
    const endColumn = Math.max(range.anchor[1], range.focus[1]);
    const columns = Array.from({ length: endColumn - startColumn + 1 }, (_, index) => startColumn + index);
    const sheetData = readSheetDataMatrix(this.#searCore.getDataEngine());
    let hasOutsideData = false;
    sheetData?.forEachStoredInRange(startRow, 0, endRow, sheetData.shape[1] - 1, (cell, _row, column) => {
      if (cell !== null && (column < startColumn || column > endColumn)) hasOutsideData = true;
    });
    const root = document.createElement('div');
    root.className = 'sear-toolbar-duplicate-dialog';

    const panel = document.createElement('div');
    panel.className = 'sear-toolbar-duplicate-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Remove duplicates');
    panel.innerHTML = `
      <button type="button" class="sear-toolbar-duplicate-close" aria-label="Close">×</button>
      <div class="sear-toolbar-duplicate-title">Remove duplicates</div>
      <label class="sear-toolbar-duplicate-row"><input type="checkbox" data-role="header-row">Exclude header row</label>
      <label class="sear-toolbar-duplicate-row">Keep per group
        <select data-role="keep" aria-label="Duplicate to keep"><option value="${
          SheetDuplicateKeepMode.First
        }">First</option><option value="${SheetDuplicateKeepMode.Last}">Last</option></select>
      </label>
      <div class="sear-toolbar-duplicate-columns"></div>
      ${
        hasOutsideData
          ? '<label class="sear-toolbar-duplicate-row"><input type="checkbox" data-role="delete-whole-rows">Delete entire rows, including data outside the selection</label>'
          : ''
      }
      <div class="sear-toolbar-duplicate-actions">
        <button type="button" data-role="cancel">Cancel</button>
        <button type="button" data-role="confirm">OK</button>
      </div>`;
    const list = panel.querySelector<HTMLElement>('.sear-toolbar-duplicate-columns');
    list?.appendChild(createDuplicateColumnCheckbox('Select all', 'all', true));
    columns.forEach((column) =>
      list?.appendChild(createDuplicateColumnCheckbox(`Column ${columnLabel(column)}`, String(column), true))
    );
    const cells = this.queries?.has(ReadSheetCellDataQuery) ? this.queries.run(ReadSheetCellDataQuery, void 0) : null;
    const headerRow = Math.min(range.anchor[0], range.focus[0]);
    const headerNames = columns.map((column) => {
      const value = cells?.getItem(headerRow, column)?.value;
      return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
    });
    const headerRowInput = panel.querySelector<HTMLInputElement>('[data-role="header-row"]');
    const updateColumnLabels = () => {
      columns.forEach((column, index) => {
        const item = list?.querySelector<HTMLInputElement>(`[data-column="${column}"]`)?.parentElement;
        if (!item?.lastChild) return;
        const label = `Column ${columnLabel(column)}`;
        item.lastChild.textContent =
          headerRowInput?.checked && headerNames[index] ? `${label}（${headerNames[index]}）` : label;
      });
    };
    headerRowInput?.addEventListener('change', updateColumnLabels);
    const wholeRowsInput = panel.querySelector<HTMLInputElement>('[data-role="delete-whole-rows"]');
    const confirmButton = panel.querySelector<HTMLButtonElement>('[data-role="confirm"]');
    if (wholeRowsInput && confirmButton) {
      confirmButton.disabled = true;
      wholeRowsInput.addEventListener('change', () => {
        confirmButton.disabled = !wholeRowsInput.checked;
      });
    }
    root.appendChild(panel);

    this.#duplicateDialog.open(
      () => root.remove(),
      () => this.surfaces.focusSheetSurface(this.#searCore.renderEngine?.renderContext?.getRoot()),
    );
    const close = () => this.#duplicateDialog.close(true);
    root.addEventListener('keydown', (event) => {
      if (!(event.target instanceof HTMLSelectElement)) this.#duplicateDialog.handleEscape(event);
    });
    panel.querySelector<HTMLElement>('.sear-toolbar-duplicate-close')?.addEventListener('click', close);
    panel.querySelector<HTMLElement>('[data-role="cancel"]')?.addEventListener('click', close);
    panel.querySelector<HTMLInputElement>('[data-column="all"]')?.addEventListener('change', (event) => {
      const checked = (event.currentTarget as HTMLInputElement).checked;
      panel.querySelectorAll<HTMLInputElement>('[data-column]:not([data-column="all"])').forEach((input) => {
        input.checked = checked;
      });
    });
    const allColumns = panel.querySelector<HTMLInputElement>('[data-column="all"]');
    const columnInputs = Array.from(panel.querySelectorAll<HTMLInputElement>('[data-column]:not([data-column="all"])'));
    columnInputs.forEach((input) =>
      input.addEventListener('change', () => {
        if (!allColumns) return;
        const selected = columnInputs.filter((column) => column.checked).length;
        allColumns.checked = selected === columnInputs.length;
        allColumns.indeterminate = selected > 0 && selected < columnInputs.length;
      })
    );
    panel.querySelector<HTMLElement>('[data-role="confirm"]')?.addEventListener('click', () => {
      const selectedColumns = Array.from(
        panel.querySelectorAll<HTMLInputElement>('[data-column]:not([data-column="all"])')
      )
        .filter((input) => input.checked)
        .map((input) => Number(input.dataset['column']));
      if (selectedColumns.length === 0) {
        this.#showToast('Select at least one column.');
        return;
      }
      const keep = panel.querySelector<HTMLSelectElement>('[data-role="keep"]')?.value as SheetDuplicateKeepMode;
      this.#commandBus?.run(DeleteDuplicateRowsCommand, {
        ...range,
        columns: selectedColumns,
        headerRow: panel.querySelector<HTMLInputElement>('[data-role="header-row"]')?.checked === true,
        keep,
      });
      close();
    });
    document.body.appendChild(root);
    panel.querySelector<HTMLButtonElement>('[data-role="cancel"]')?.focus();
  }

  #openCellNumberFormatDialog(): void {
    this.#openFormatDialog(false);
  }

  #openCellFormatDialog(): void {
    this.#openFormatDialog(true);
  }

  #setTextIndent(indent: number | 'increase' | 'decrease'): void {
    const ranges = this.#getVisibleRanges().map((range) => ({ ...range, indent }));
    if (ranges.length) this.#commandBus?.run(SetRangeTextIndentCommand, { ranges });
  }

  #setTextWrap(wrap: boolean): void {
    const ranges = this.#getVisibleRanges().map((range) => ({ ...range, wrap }));
    if (ranges.length) this.#commandBus?.run(SetRangeTextWrapCommand, { ranges });
  }

  #openFormatDialog(full: boolean): void {
    const range = this.#getSelectionRange();
    if (!range || !this.queries?.has(ReadSheetCellFormatQuery)) return;
    const [row, column] = range.anchor;
    const currentFormat = this.queries.run(ReadSheetCellFormatQuery, void 0).getItem(row, column);
    const sampleValue =
      this.#formulaResults?.getFormulaResult(row, column) ??
      (this.queries.has(ReadSheetCellDataQuery)
        ? this.queries.run(ReadSheetCellDataQuery, void 0).getItem(row, column)?.value
        : void 0);
    this.#refreshCellFormatStatus();
    const textState = full ? this.#readGridInlineStyleState() : null;
    const textLayout = full ? readSheetCellTextStyles(this.#searCore.getDataEngine())?.getItem(row, column) : null;
    const protectionRanges = full ? this.#getSelectionRanges() : [];
    const protectionCommands = this.#commandBus?.has(SetRangeCellProtectionCommand) ? this.#commandBus : undefined;
    const currentProtection = protectionRanges.length && this.queries.has(ReadRangeCellProtectionQuery)
      ? this.queries.run(ReadRangeCellProtectionQuery, protectionRanges) : undefined;
    const currentTextStyle = textState
      ? Object.fromEntries(Object.entries(textState).map(([key, status]) => [key, status.value]))
      : undefined;
    (this.#cellNumberFormatDialog ??= this.#adapters.createCellFormat()).open({
      currentFormat,
      sampleValue,
      groupChanges: (apply) => this.#commandBus?.withHistoryGroup(apply),
      onApply: (format) => this.#setCellFormat(format),
      sections: full
        ? {
            currentBorder: this.queries.has(ReadSheetCellBorderQuery)
              ? this.queries.run(ReadSheetCellBorderQuery, { row, column }) : null,
            currentAlignment: readSheetCellAlignments(this.#searCore.getDataEngine())?.getItem(row, column),
            currentVerticalAlignment: readSheetCellVerticalAlignments(this.#searCore.getDataEngine())?.getItem(
              row,
              column
            ),
            currentFill: readSheetCellFills(this.#searCore.getDataEngine())?.getItem(row, column),
            currentTextStyle,
            currentWrap: textLayout?.wrap,
            currentIndent: textLayout?.indent,
            currentProtection,
            textStyleEnabled: textState?.['bold']?.enabled === true,
            onApplyAlignment: (value) => this.#setAlignment(value),
            onApplyVerticalAlignment: (value) => this.#setVerticalAlignment(value),
            onApplyWrap: this.#commandBus?.has(SetRangeTextWrapCommand) ? (value) => this.#setTextWrap(value) : undefined,
            onApplyIndent: this.#commandBus?.has(SetRangeTextIndentCommand) ? (value) => this.#setTextIndent(value) : undefined,
            onApplyProtection: protectionCommands
              ? (protection) => protectionCommands.run(SetRangeCellProtectionCommand, { ranges: protectionRanges, protection })
              : undefined,
            onApplyTextStyle: (attrs) => this.#setEmbeddedInlineStyle(attrs),
            onApplyBorder: (preset: SheetBorderPreset, stroke: SheetBorderStroke) => {
              if (!this.#commandBus?.has(SetRangeCellBorderCommand)) return;
              const borders = this.#getVisibleRanges().map((selection) => ({ ...selection, preset, stroke }));
              if (borders.length) this.#commandBus?.run(SetRangeCellBorderCommand, { borders });
            },
            onApplyFill: (fill) => {
              if (!this.#commandBus?.has(SetRangeCellFillCommand)) return;
              const fills = this.#getVisibleRanges().map((selection) => ({ ...selection, fill: fill as SheetCellFill | null }));
              if (fills.length) this.#commandBus?.run(SetRangeCellFillCommand, { fills });
            },
          }
        : undefined,
    });
  }

  #deleteSelectedCells(mode: SheetDeleteCellsMode): void {
    const selection = this.#getSelectionRange();
    const data = readSheetDataMatrix(this.#searCore.getDataEngine());
    if (!selection || !data || !this.#commandBus) return;
    const start: [number, number] = [
      Math.min(selection.anchor[0], selection.focus[0]),
      Math.min(selection.anchor[1], selection.focus[1]),
    ];
    const end: [number, number] = [
      Math.max(selection.anchor[0], selection.focus[0]),
      Math.max(selection.anchor[1], selection.focus[1]),
    ];
    if (mode === 'row' || mode === 'column') {
      const rows = mode === 'row';
      const intervals = selectedAxisIntervals(rows ? this.#getVisibleRanges() : this.#getSelectionRanges(), rows ? 0 : 1);
      const commands = this.#commandBus;
      commands.withHistoryGroup(() => {
        for (const interval of intervals) commands.run(rows ? DeleteRowCommand : DeleteColumnCommand, interval);
      });
      return;
    }
    if (this.#rejectMultipleRanges('Shifting cells in')) return;
    const vertical = mode === 'up';
    const axis = vertical ? 0 : 1;
    const next = end[axis] + 1;
    if (next >= data.shape[axis]) {
      this.#commandBus.run(ClearRangeContentsCommand, selection);
      if (this.#commandBus.has(ClearRangeStylesCommand)) this.#commandBus.run(ClearRangeStylesCommand, selection);
      return;
    }
    const sourceStart = [...start] as [number, number];
    const sourceEnd = [...end] as [number, number];
    sourceStart[axis] = next;
    sourceEnd[axis] = data.shape[axis] - 1;
    this.#commandBus.run(MoveSheetRangeCommand, {
      deleteShift: mode,
      source: { start: sourceStart, end: sourceEnd },
      target: start,
      overwrite: true,
    });
    this.#commandBus.run(SelectRangeCommand, { anchor: start, focus: start, ensureVisible: true });
  }

  #goToSelection(choice: SheetGoToChoice, address: string): string | null {
    const data = readSheetDataMatrix(this.#searCore.getDataEngine());
    const selection = this.#getSelectionRange();
    if (!data || !selection || !this.#commandBus) return 'Sheet unavailable';
    if (choice === 'address') {
      const range = parseAddress(address, data.shape);
      if (!range || [...range.anchor, ...range.focus].some((value, axis) => value < 0 || value >= data.shape[axis % 2]))
        return 'Enter a valid cell or range reference.';
      this.#commandBus.run(SelectRangeCommand, { ...range, ensureVisible: true });
      return null;
    }
    if (choice === 'region') {
      const range = this.queries?.has(GetSheetDataRegion)
        ? this.queries.run(GetSheetDataRegion, selection.anchor)
        : this.#getAdjacentDataRange(selection.anchor);
      this.#commandBus.run(SelectRangeCommand, {
        anchor: [...(range?.start ?? selection.anchor)],
        focus: [...(range?.end ?? selection.anchor)],
        ensureVisible: true,
      });
      return null;
    }

    const merges = readSheetCellMerges(this.#searCore.getDataEngine());
    const points = findSheetSelectionMatches(choice, this.#getSelectionRanges(), data, (row, column) =>
      this.#formulaResults?.getFormulaResult(row, column) !== undefined || !!merges?.findRange(row, column));
    if (typeof points === 'string') return points;
    points.forEach(([row, column], index) =>
      this.#commandBus!.run(SelectRangeCommand, {
        anchor: [row, column],
        focus: [row, column],
        additionalSelectionMode:
          index === 0 ? SheetAdditionalSelectionMode.Clear : SheetAdditionalSelectionMode.AppendCurrent,
        ensureVisible: index === points.length - 1,
      })
    );
    return null;
  }

  #insertHyperlink(draft: SheetHyperlinkDraft): string | null {
    if (
      !this.#commandBus?.has(StartFormulaBarEditCommand) ||
      !this.#commandBus.has(SetFormulaBarDraftCommand) ||
      !this.#commandBus.has(CommitCellEditCommand)
    )
      return 'A hyperlink cannot be inserted in the current cell.';
    if (draft.kind === 'web') {
      try {
        const url = new URL(draft.target);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'Enter a valid web address.';
      } catch {
        return 'Enter a valid web address.';
      }
    } else if (draft.kind === 'workbook') {
      if (!/^#(?:(?:'[^']+'|[^!#]+)!)?[A-Z]+[1-9]\d*$/.test(draft.target)) return 'Enter a valid sheet and cell.';
      const separator = draft.target.lastIndexOf('!');
      const sheetName = separator < 0 ? '' : draft.target.slice(1, separator).replace(/^'|'$/g, '').replaceAll("''", "'");
      const shape = sheetName && this.#sheetNavigation
        ? this.#sheetNavigation.findSheet(sheetName)?.shape
        : readSheetDataMatrix(this.#searCore.getDataEngine())?.shape;
      const address = draft.target.slice(Math.max(1, separator + 1));
      const target = shape && parseAddress(address, shape);
      if (!shape || !target || target.anchor.some((index, axis) => index < 0 || index >= shape[axis]))
        return 'Cell address is outside the sheet bounds.';
    } else if (!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(?:\?subject=.*)?$/.test(draft.target)) {
      return 'Enter a valid email address.';
    }
    const escape = (text: string) => text.replaceAll('"', '""');
    const formula = `=HYPERLINK("${escape(draft.target)}","${escape(draft.label || draft.target)}")`;
    this.#commandBus.run(StartFormulaBarEditCommand, void 0);
    this.#commandBus.run(SetFormulaBarDraftCommand, {
      text: formula,
      selectionStart: formula.length,
      selectionEnd: formula.length,
    });
    this.#commandBus.run(CommitCellEditCommand, void 0);
    return null;
  }

  async #toggleMergeCells(): Promise<void> {
    if (this.#rejectMultipleRanges('Merging')) return;
    const range = this.#getSelectionRange();
    if (!range || !this.#commandBus || this.#mergePending) return;
    const mountedRoot = this.#toolbarRoot;
    this.#mergePending = true;
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const analysis = this.queries?.run(AnalyzeMergeCellsQuery, range);
        if (!analysis || analysis.discardedCells.length === 0) {
          try {
            this.#commandBus.run(ToggleMergeCellsCommand, range);
            return;
          } catch (error) {
            if (error instanceof SheetCellMergeConfirmationError) continue;
            throw error;
          }
        }
        const confirmed = await this.#userInteraction.confirm({
          title: 'Merge cells',
          message:
            'Merging keeps only the top-leftmost nonempty cell value in the range. Other values will be cleared. Merge anyway?',
          confirmLabel: 'Merge',
          cancelLabel: 'Cancel',
        });
        if (!confirmed || this.#toolbarRoot !== mountedRoot) return;
        try {
          this.#commandBus.run(ToggleMergeCellsCommand, { ...range, confirmation: analysis });
          return;
        } catch (error) {
          if (error instanceof SheetCellMergeConfirmationError && error.details['reason'] === 'changed') continue;
          throw error;
        }
      }
      this.platform.warn('Sheet contents changed while confirming the merge.');
    } catch (error) {
      this.platform.warn('Toolbar cell merge failed.', error);
    } finally {
      this.#mergePending = false;
    }
  }
}

function readUniformAlignment(
  matrix: AlignmentMatrix | VerticalAlignmentMatrix,
  ranges: readonly { readonly anchor: readonly [number, number]; readonly focus: readonly [number, number] }[],
  defaultValue: string
): string | null {
  let cells = 0;
  let overrides = 0;
  let value: string | null = null;
  let mixed = false;
  for (const range of ranges) {
    const startRow = Math.min(range.anchor[0], range.focus[0]);
    const endRow = Math.max(range.anchor[0], range.focus[0]);
    const startColumn = Math.min(range.anchor[1], range.focus[1]);
    const endColumn = Math.max(range.anchor[1], range.focus[1]);
    cells += (endRow - startRow + 1) * (endColumn - startColumn + 1);
    matrix.forEachStored((alignment, row, column) => {
      if (row < startRow || row > endRow || column < startColumn || column > endColumn) return;
      overrides += 1;
      if (value !== null && value !== alignment) mixed = true;
      value = alignment;
    });
  }
  if (cells === 0) return null;
  if (overrides === 0) return defaultValue;
  return mixed || overrides < cells ? null : value;
}

const DISABLED_INLINE_STYLE_STATUS = { enabled: false, active: false, value: null } as const;
type SheetInlineStyleControl =
  | { readonly kind: 'toggle'; readonly testId: string; readonly styleKey: string }
  | { readonly kind: 'value'; readonly testId: string; readonly styleKey: string; readonly emptyValueLabel: string }
  | { readonly kind: 'palette'; readonly testId: string; readonly styleKey: string };

const INLINE_STYLE_CONTROLS = [
  { kind: 'toggle', testId: 'toolbar-bold', styleKey: 'bold' },
  { kind: 'toggle', testId: 'toolbar-italic', styleKey: 'italic' },
  { kind: 'toggle', testId: 'toolbar-underline', styleKey: 'underline' },
  { kind: 'toggle', testId: 'toolbar-crossOut', styleKey: 'strikethrough' },
  { kind: 'value', testId: 'font-family-select', styleKey: 'fontFamily', emptyValueLabel: 'Default' },
  { kind: 'value', testId: 'font-size-select', styleKey: 'fontSize', emptyValueLabel: 'Default' },
  { kind: 'palette', testId: 'font-color', styleKey: 'color' },
] as const satisfies readonly SheetInlineStyleControl[];
const DISABLED_INLINE_STYLE_STATE: InlineStyleState = Object.fromEntries(
  INLINE_STYLE_CONTROLS.map(({ styleKey }) => [styleKey, DISABLED_INLINE_STYLE_STATUS])
);

function createDuplicateColumnCheckbox(label: string, column: string, checked: boolean): HTMLElement {
  const item = document.createElement('label');
  item.className = 'sear-toolbar-duplicate-column';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.dataset['column'] = column;
  input.checked = checked;
  item.appendChild(input);
  item.append(label);
  return item;
}

function columnLabel(columnIndex: number): string {
  let value = columnIndex + 1;
  let label = '';
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

function createFontStyleUpdate(controlId: string | undefined, label: string): Readonly<Record<string, unknown>> | null {
  if (controlId === 'font-family-select') return { fontFamily: label === 'Default' ? null : label };
  if (controlId !== 'font-size-select') return null;
  const fontSize = Number(label);
  return Number.isFinite(fontSize) && fontSize > 0 ? { fontSize } : null;
}

/** Default Sheet toolbar with the host's registered adapters. */
@Injectable()
export class WebToolbar extends SheetToolbarPresenter {}
