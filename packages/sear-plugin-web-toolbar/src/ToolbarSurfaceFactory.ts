import type { Platform } from '@searsuite/sear-foundation-platform';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { OverlayPlugin } from '@searsuite/sear-render';
import type { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';
import type { StatusNoticeAdapter } from './StatusNoticeAdapter';
import type { ControlEventScope } from './ControlEventScope';
import type { ToolbarBindingsAdapter } from './ToolbarBindingsAdapter';
import type { SheetAccessibleGridAdapter } from './SheetAccessibleGridAdapter';
import type { MenuOverlayAdapter } from './MenuOverlayAdapter';
import type { CellBorderPanelAdapter } from './CellBorderPanelAdapter';

/** Host type parameters are bound once at the composition root. */
export interface ToolbarHost {
  readonly target: unknown;
  readonly button: unknown;
  readonly context: unknown;
  readonly key: unknown;
  readonly surface: unknown;
  readonly eventSource: unknown;
  readonly events: object;
  readonly root: unknown;
}

/** Per-editor resources shared by the sheet, formula, document and bottom bars. */
export abstract class ToolbarSurfaceFactory<H extends ToolbarHost> {
  public static readonly symbol = Symbol.for('ToolbarSurfaceFactory');
  public abstract createNotice(platform: Platform, appearance: string): StatusNoticeAdapter<H['context']>;
  public abstract createBindings(commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin,
    focus: FocusPlugin): ToolbarBindingsAdapter<H['target'], H['key'], H['context']>;
  public abstract createEvents(platform: Platform): ControlEventScope<H['eventSource'], H['events'], H['root']>;
  public abstract focusSheetSurface(surface: unknown): boolean;
  public abstract createAccessibleGrid(id: string): SheetAccessibleGridAdapter<H['surface']>;
  public abstract createOverlay(key: string, platform: Platform, commands: PresentationCommandBus,
    overlays: OverlayPlugin): MenuOverlayAdapter<H['target']>;
  public abstract createFillPalette(apply: (color: string | null) => void): H['target'];
  public abstract createBorderPanel(): CellBorderPanelAdapter<H['context'], H['target']>;
}
