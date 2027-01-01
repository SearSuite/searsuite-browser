/** Passive overlay that never acquires keyboard focus. */
export abstract class ToolbarHintAdapter {
  public abstract show(remove: () => void): void;
  public abstract close(): void;
}
