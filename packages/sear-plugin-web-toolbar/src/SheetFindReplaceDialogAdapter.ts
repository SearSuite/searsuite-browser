/** Modeless search session for one sheet. */
export abstract class SheetFindReplaceDialogAdapter {
  public abstract open(): void;
  public abstract destroy(): void;
}
