import type { SheetSortRangeInput } from '@searsuite/sear-plugin-sort';
/** Sort settings for a selected range and its active column. */
export abstract class SheetSortDialogAdapter {
  public abstract open(range: SheetSortRangeInput['range'], selectedColumn: number, headerNames?: readonly string[]): void;
  public abstract destroy(): void;
}
