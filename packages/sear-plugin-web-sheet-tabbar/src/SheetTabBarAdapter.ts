import type { ToolbarPanelAdapter } from '@searsuite/sear-plugin-web-toolbar';
import type { SheetTabBarModel } from './SheetBottomBarModels';

/** Platform-neutral lifecycle contract for a sheet tab-bar renderer. */
export abstract class SheetTabBarAdapter<TTarget = unknown, TKey = unknown> {
  /** Identifies the registered renderer for sheet tabs. */
  public static readonly symbol: symbol = Symbol.for('SheetTabBarAdapter');

  /** Rebind the context menu when the active editor is replaced. */
  public bindMenu?(menu: ToolbarPanelAdapter<TTarget, TKey> | undefined): void;
  /** Capture and restore the focused tab across updates or a remount. */
  public getFocusedSheetId?(): string | undefined;
  public focusSheetTab?(sheetId: string): void;
  /** Attaches the sheet tabs to the supplied host target. */
  public abstract mount(target: TTarget, model: SheetTabBarModel): void;
  /** Refreshes the controls from the latest workbook model. */
  public abstract update(model: SheetTabBarModel): void;
  /** Releases the resources and subscriptions owned by these controls. */
  public abstract destroy(): void;
}
