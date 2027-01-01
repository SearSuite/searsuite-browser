import type { SheetCommandBus } from '@searsuite/sear-assembly-commands';
import type { SheetFreezeState } from '@searsuite/sear-plugin-freeze';
import type { FixedRowMatrix } from '@searsuite/sear-plugin-fixed-row';

export interface SheetFreezeSelection {
  readonly anchor: readonly [number, number];
  readonly focus: readonly [number, number];
  readonly sheetShape?: readonly [number, number];
}
/** Freeze and fixed-row choices for the current selection. */
export abstract class SheetFreezeMenuAdapter<TTarget> {
  public abstract open(anchor: TTarget, selection: SheetFreezeSelection, freeze: SheetFreezeState,
    fixedRows: FixedRowMatrix | null, commands: SheetCommandBus): void;
  public abstract close(): void;
  public abstract dispose(): void;
}
