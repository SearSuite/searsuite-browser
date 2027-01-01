export type SheetGoToChoice = 'address' | 'constants' | 'formulas' | 'blanks' | 'region';

/** Platform-neutral lifecycle and input contract for the sheet dialog. */
export abstract class SheetGoToDialogAdapter {
  public abstract open(onApply: (choice: SheetGoToChoice, address: string) => string | null, onClose: () => void): void;
  public abstract destroy(): void;
}
