import type { SheetBorderPreset, SheetBorderStroke } from '@searsuite/sear-plugin-cell-border';
export type ApplyBorder = (preset: SheetBorderPreset, stroke: SheetBorderStroke) => void;
/** Stroke selection shared by table and sheet border controls. */
export abstract class CellBorderPanelAdapter<TContext, TTarget> {
  public abstract applyCurrent(apply: ApplyBorder): void;
  public abstract createPanel(context: TContext, apply: ApplyBorder, options?: { readonly showLabels?: boolean; readonly clearLabel?: string }): TTarget;
}
