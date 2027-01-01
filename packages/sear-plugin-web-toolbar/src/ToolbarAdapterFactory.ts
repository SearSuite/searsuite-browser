import type { SheetCommandBus } from '@searsuite/sear-assembly-commands';
import type { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import type { CellFormatDialogAdapter } from './CellFormatDialogAdapter';
import type { FormulaAssistAdapter } from './FormulaAssistAdapter';
import type { SheetDeleteCellsDialogAdapter } from './SheetDeleteCellsDialogAdapter';
import type { SheetGoToDialogAdapter } from './SheetGoToDialogAdapter';
import type { SheetHyperlinkDialogAdapter } from './SheetHyperlinkDialogAdapter';

/** Creates editor-local controls. The toolbar owns each returned adapter and releases it on teardown. */
export abstract class ToolbarAdapterFactory {
  public static readonly symbol = Symbol.for('ToolbarAdapterFactory');
  public abstract createCellFormat(): CellFormatDialogAdapter;
  public abstract createDeleteCells(): SheetDeleteCellsDialogAdapter;
  public abstract createGoTo(): SheetGoToDialogAdapter;
  public abstract createHyperlink(): SheetHyperlinkDialogAdapter;
  public abstract createFormulaAssist(observations: ObservationRegistry, commands: SheetCommandBus): FormulaAssistAdapter | null;
}
