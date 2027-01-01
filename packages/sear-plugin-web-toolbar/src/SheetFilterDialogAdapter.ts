/** Filter editor for a column selected from the header or toolbar. */
export abstract class SheetFilterDialogAdapter {
  public abstract open(selectedColumn: number): void;
  public abstract destroy(): void;
}
