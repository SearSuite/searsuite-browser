import type { ShortcutEvent } from '@searsuite/sear-render-input';
import type { Platform } from '@searsuite/sear-foundation-platform';
import type { ToolbarPanelAdapter } from './ToolbarPanelAdapter';
import type { ToolbarDialogAdapter } from './ToolbarDialogAdapter';
import type { ToolbarHintAdapter } from './ToolbarHintAdapter';
import type { StatusNoticeAdapter } from './StatusNoticeAdapter';

export type ToolbarShortcut = (handle: (event: ShortcutEvent) => boolean) => () => void;
export type ToolbarTextScope = (active: () => boolean, focus: () => void) => () => void;

/** Editor-local registrations shared by toolbars, menus, feedback and workbook controls. */
export abstract class ToolbarBindingsAdapter<TTarget, TKey, TContext> {
  public abstract shortcut(key: string, priority: number, duringEdit?: boolean): ToolbarShortcut;
  public abstract textScope(key: string, priority: number): ToolbarTextScope;
  public abstract panel(key: string): ToolbarPanelAdapter<TTarget, TKey>;
  public abstract dialog(key: string, buttonShortcuts?: readonly string[]): ToolbarDialogAdapter<TTarget>;
  public abstract hint(key: string): ToolbarHintAdapter;
  public abstract notice(key: string, platform: Platform, appearance: string): StatusNoticeAdapter<TContext>;
  public abstract dispose(): void;
}

/** A toolbar menu and its submenus share one Escape and focus boundary. */
export function registerToolbarPopovers<TTarget, TKey, TContext>(
  bindings: ToolbarBindingsAdapter<TTarget, TKey, TContext>,
): ToolbarPanelAdapter<TTarget, TKey> {
  return bindings.panel('sheet.toolbarPopovers');
}
