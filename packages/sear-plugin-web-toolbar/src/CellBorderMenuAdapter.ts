import { CellBorderPanelAdapter, type ApplyBorder } from './CellBorderPanelAdapter';

/** Owns the popup lifecycle in addition to the border selection surface. */
export abstract class CellBorderMenuAdapter<TContext, TTarget> extends CellBorderPanelAdapter<TContext, TTarget> {
  public abstract open(anchor: TTarget, apply: ApplyBorder): void;
  public abstract close(): void;
  public abstract dispose(): void;
}
