/** Cascading insertion actions anchored to a toolbar control. */
export abstract class ToolbarInsertMenuAdapter<TTarget> {
  public abstract close(): void;
  public abstract open(anchor: TTarget): void;
  public abstract toggle(anchor: TTarget): void;
}
