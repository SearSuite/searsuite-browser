/** A listener group can release a rebuilt control subtree or the entire mount. */
export abstract class ControlEventScope<TTarget, TEvents, TRoot> {
  public abstract listen<K extends keyof TEvents>(target: TTarget, type: K, listener: (event: TEvents[K]) => void): void;
  public abstract release(root: TRoot): void;
  public abstract clear(): void;
}
