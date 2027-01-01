/** One replaceable transient message, local to the owning editor. */
export abstract class StatusNoticeAdapter<TContext> {
  public abstract show(context: TContext, text: string, expire?: () => void): void;
  public abstract close(): void;
}
