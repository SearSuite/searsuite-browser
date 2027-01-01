export interface ToolbarDialogOptions {
  nonModal?: boolean;
  restoreFocus?: () => void;
}

/** Mount one dialog and release its dismissal and focus bindings when closed. */
export abstract class ToolbarDialogAdapter<TTarget> {
  public abstract mount(root: TTarget, cancel: () => void, options?: ToolbarDialogOptions): void;
  public abstract close(restoreFocus?: boolean): void;
}
