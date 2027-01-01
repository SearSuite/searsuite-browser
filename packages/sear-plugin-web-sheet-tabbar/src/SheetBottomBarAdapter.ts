import type { PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';

/** Platform-neutral lifecycle contract for a complete bottom-bar renderer. */
export abstract class SheetBottomBarAdapter<TTarget = unknown, TOptions = unknown> {
  /** Identifies the registered renderer for workbook controls. */
  public static readonly symbol: symbol = Symbol.for('SheetBottomBarAdapter');

  /** Attaches the workbook controls to the supplied host target. */
  public abstract mount(target: TTarget, options?: TOptions): void;
  /** Releases the resources and subscriptions owned by these controls. */
  public abstract destroy(): void;
}

/** Workbook controls register shortcuts before mounting the first editor. */
export abstract class WorkbookBottomBarAdapter<TTarget, TOptions> extends SheetBottomBarAdapter<TTarget, TOptions> {
  public abstract createShortcutPlugin(): NonNullable<PresentationPluginOptions['presentationPlugins']>[number];
}
