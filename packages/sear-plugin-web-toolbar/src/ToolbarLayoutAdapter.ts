import type { ToolbarPanelAdapter } from './ToolbarPanelAdapter';
import type { ToolbarInsertMenuAdapter } from './ToolbarInsertMenuAdapter';
import type { ToolbarPopoverAdapter } from './ToolbarPopoverAdapter';

export type ToolbarSelectionHandler = (id: string | undefined, label: string, value?: string | null) => void;

/** Composes the command surface and its contextual menus. */
export abstract class ToolbarLayoutAdapter<TTarget, TKey> {
  public abstract create(panel: ToolbarPanelAdapter<TTarget, TKey>, unavailable: () => void, select?: ToolbarSelectionHandler,
    available?: (label: string) => boolean, restore?: (anchor: TTarget) => void): TTarget;
  public abstract createInsertMenu(unavailable: () => void): ToolbarInsertMenuAdapter<TTarget>;
  public abstract createPopovers(panel: ToolbarPanelAdapter<TTarget, TKey>, available?: (label: string) => boolean,
    restore?: (anchor: TTarget) => void): ToolbarPopoverAdapter<TTarget>;
}
