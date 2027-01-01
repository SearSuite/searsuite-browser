/** A focus-owning panel. Only the active owner may handle cancellation. */
export abstract class ToolbarPanelAdapter<TTarget, TKey> {
  public abstract get active(): boolean;
  public abstract handleEscape(event: TKey): void;
  public abstract open(remove: () => void, restoreFocus: () => void, focusWithin?: TTarget): void;
  public abstract close(restoreFocus?: boolean): void;
}
