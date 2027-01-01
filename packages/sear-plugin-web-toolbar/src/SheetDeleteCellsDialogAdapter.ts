export type SheetDeleteCellsMode = 'left' | 'up' | 'row' | 'column';

/** Platform-neutral lifecycle and input contract for the sheet dialog. */
export abstract class SheetDeleteCellsDialogAdapter {
  public abstract open(onApply: (mode: SheetDeleteCellsMode) => void): void;
  public abstract destroy(): void;
}
