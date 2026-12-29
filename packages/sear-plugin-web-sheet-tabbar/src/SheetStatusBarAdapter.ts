import type { SheetStatusBarModel } from './SheetBottomBarModels';

/** Platform-neutral lifecycle contract for a sheet status-bar renderer. */
export abstract class SheetStatusBarAdapter<TTarget = unknown> {
  /** Identifies the registered renderer for status and zoom controls. */
  public static readonly symbol: symbol = Symbol.for('SheetStatusBarAdapter');

  /** Attaches the status and zoom controls to the supplied host target. */
  public abstract mount(target: TTarget, model: SheetStatusBarModel): void;
  /** Refreshes the controls from the latest workbook model. */
  public abstract update(model: SheetStatusBarModel): void;
  /** Releases the resources and subscriptions owned by these controls. */
  public abstract destroy(): void;
}
