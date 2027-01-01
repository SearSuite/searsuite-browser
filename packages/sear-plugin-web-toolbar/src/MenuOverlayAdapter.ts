/** Owns one anchored or point-positioned menu and its focus restoration. */
export abstract class MenuOverlayAdapter<TTarget> {
  public abstract get trigger(): TTarget | undefined;
  public abstract open(menu: TTarget, anchor: TTarget | { x: number; y: number }): void;
  public abstract close(restoreFocus?: boolean): void;
  public abstract dispose(): void;
}
