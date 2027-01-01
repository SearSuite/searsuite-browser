import type { SheetFilterHeaderBindingAdapter } from './SheetFilterHeaderBindingAdapter';
import type { FormatPainterBindingAdapter } from './FormatPainterBindingAdapter';
import type { ClearStyleBindingAdapter } from './ClearStyleBindingAdapter';
import type { CellBorderMenuAdapter } from './CellBorderMenuAdapter';
import type { SheetFreezeMenuAdapter } from './SheetFreezeMenuAdapter';
import type { SheetContextMenuAdapter } from './SheetContextMenuAdapter';
import type { DataValidationFeedbackAdapter } from './DataValidationFeedbackAdapter';
import type { SheetSortDialogAdapter } from './SheetSortDialogAdapter';
import type { SheetFilterDialogAdapter } from './SheetFilterDialogAdapter';
import type { SheetFindReplaceDialogAdapter } from './SheetFindReplaceDialogAdapter';
import type { CellHighlightDialogAdapter } from './CellHighlightDialogAdapter';
import type { DataValidationDialogAdapter } from './DataValidationDialogAdapter';
import type { CheckboxControllerAdapter } from './CheckboxControllerAdapter';
import type { DropdownControllerAdapter } from './DropdownControllerAdapter';
import type { CellNumberFormatMenuAdapter } from './CellNumberFormatMenuAdapter';
import type { ToolbarLayoutAdapter } from './ToolbarLayoutAdapter';
import type { SheetCommandBus, SheetQueryRegistry, PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { SheetFindMatch } from '@searsuite/sear-plugin-find-replace';
import type { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import type { TextInput } from '@searsuite/sear-render-input';
import type { OverlayPlugin, I18nPlugin } from '@searsuite/sear-render';
import type { Platform } from '@searsuite/sear-foundation-platform';
import type { DataValidationKind } from '@searsuite/sear-plugin-data-validation';
import type { SearCoreSheet } from '@searsuite/sear-assembly-core';
import type { ToolbarDialogAdapter } from './ToolbarDialogAdapter';
import type { ToolbarHintAdapter } from './ToolbarHintAdapter';
import type { ToolbarPanelAdapter } from './ToolbarPanelAdapter';
import type { ToolbarHost, ToolbarSurfaceFactory } from './ToolbarSurfaceFactory';
import type { ToolbarShortcut } from './ToolbarBindingsAdapter';
import type { ConditionalRuleExtension } from './ConditionalRuleList';

type Selection = { anchor: [number, number]; focus: [number, number] };
type SelectionReader = () => Selection | null;
type MatchRect = { left: number; right: number; top: number; bottom: number };
type Panel<H extends ToolbarHost> = ToolbarPanelAdapter<H['target'], H['key']>;
type Dialog<H extends ToolbarHost> = ToolbarDialogAdapter<H['target']>;
type Picker<H extends ToolbarHost> = { shortcut: ToolbarShortcut; panel: Panel<H> };

/** Type-only so a factory may provide either a field or a lazy prototype getter. */
export interface ToolbarControlFactory<H extends ToolbarHost> {
  /** Used when the editor has no surface override. Shared factories must not retain the active editor. */
  readonly defaultSurfaces?: ToolbarSurfaceFactory<H> | undefined;
}

/** Creates the sheet controls owned by a toolbar. Lazy controls are created only when invoked. */
export abstract class ToolbarControlFactory<H extends ToolbarHost> {
  public static readonly symbol = Symbol.for('ToolbarControlFactory');
  public abstract createClearStyleBinding(): ClearStyleBindingAdapter<H['button']>;
  public abstract createFormatPainterBinding(): FormatPainterBindingAdapter<H['button']>;
  public abstract createSheetFilterHeaderBinding(): SheetFilterHeaderBindingAdapter;
  public abstract createLayout(): ToolbarLayoutAdapter<H['target'], H['key']>;
  public abstract createCellBorderMenu(platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin,
    surfaces?: ToolbarSurfaceFactory<H>):
    CellBorderMenuAdapter<H['context'], H['target']>;
  public abstract createSheetFreezeMenu(platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin,
    surfaces?: ToolbarSurfaceFactory<H>):
    SheetFreezeMenuAdapter<H['target']>;
  public abstract createSheetContextMenu(platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin,
    i18n: I18nPlugin, surfaces?: ToolbarSurfaceFactory<H>): SheetContextMenuAdapter;
  public abstract createDataValidationFeedback(hint: ToolbarHintAdapter, core: SearCoreSheet, queries: SheetQueryRegistry,
    selection: SelectionReader, platform: Platform): DataValidationFeedbackAdapter;
  public abstract createSheetSortDialog(dialog: Dialog<H>, commands: SheetCommandBus, focus?: () => void): SheetSortDialogAdapter;
  public abstract createSheetFilterDialog(dialog: Dialog<H>, commands: SheetCommandBus, queries: SheetQueryRegistry,
    platform: Platform): SheetFilterDialogAdapter;
  public abstract createSheetFindReplaceDialog(panel: Panel<H>, commands: SheetCommandBus, queries: SheetQueryRegistry,
    selection: SelectionReader, platform: Platform, focus?: () => void, observations?: ObservationRegistry,
    selections?: () => Selection[], matchRect?: (match: SheetFindMatch) => MatchRect | null): SheetFindReplaceDialogAdapter;
  public abstract createCellHighlightDialog(dialog: Dialog<H>, commands: SheetCommandBus, queries: SheetQueryRegistry,
    selection: SelectionReader, selections: () => Selection[], rules: ConditionalRuleExtension<H['target']>): CellHighlightDialogAdapter;
  public abstract createDataValidationDialog(dialog: Dialog<H>, commands: SheetCommandBus, queries: SheetQueryRegistry,
    selection: SelectionReader, platform: Platform, selections: () => Selection[], canEvaluate: (kind: DataValidationKind) => boolean,
    surfaces?: ToolbarSurfaceFactory<H>):
    DataValidationDialogAdapter;
  public abstract createCheckboxController(bindings: Picker<H>, button: H['button'], surface: unknown, platform: Platform,
    commands: SheetCommandBus, queries: SheetQueryRegistry, validate: () => void,
    surfaces?: ToolbarSurfaceFactory<H>): CheckboxControllerAdapter;
  public abstract createDropdownController(bindings: Picker<H>, button: H['button'], surface: unknown, platform: Platform,
    commands: SheetCommandBus, queries: SheetQueryRegistry, observations: ObservationRegistry,
    configure: (ruleId?: string) => void, input?: TextInput, surfaces?: ToolbarSurfaceFactory<H>): DropdownControllerAdapter;
  public abstract createCellNumberFormatMenu(): CellNumberFormatMenuAdapter;
}
