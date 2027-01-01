/** Toolbar choices owned by the active overlay. */
export abstract class ToolbarPopoverAdapter<TTarget> {
  public abstract close(): void;
  public abstract open(key: string, anchor: TTarget, select?: (label: string, value?: string | null) => void): boolean;
}
