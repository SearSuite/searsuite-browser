import type { SheetFormulaBarState } from '@searsuite/sear-plugin-cell-editor';
import type { SheetCellDataReader } from '@searsuite/sear-domain-sheet';
import type { IFormulaRichResultProvider } from '@searsuite/sear-domain-formula-engine';
/** Accessible projection of the cell neighborhood around the current selection. */
export abstract class SheetAccessibleGridAdapter<TSurface> {
  public abstract mount(surface: TSurface): void;
  public abstract render(state: SheetFormulaBarState, cells: SheetCellDataReader | null, results?: IFormulaRichResultProvider, chinese?: boolean): void;
  public abstract focus(): void;
  public abstract destroy(): void;
}
