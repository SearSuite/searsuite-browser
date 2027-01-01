import { FormatDocTableCellsCommand, type DocTableActionSelection } from '@searsuite/sear-assembly-doc';
import { ReadRenderedDocTableCellAlignmentQuery, type DocViewRuntime } from '@searsuite/sear-assembly-setup';
import { DocTableSelectionMode } from '@searsuite/sear-domain-doc';
import { DocActionMenuAdapter } from './DocActionMenuAdapter';

/** Derives the table menu from the selected region and this editor's capabilities. */
export abstract class DocTableMenuAdapter extends DocActionMenuAdapter {
  protected tableMenu(runtime: DocViewRuntime, target: DocTableActionSelection) {
    const mode = target.selection.mode;
    const label = mode === DocTableSelectionMode.Rows ? 'doc.table.rowActions'
      : mode === DocTableSelectionMode.Columns ? 'doc.table.columnActions' : 'doc.table.cellActions';
    const formatting = mode === DocTableSelectionMode.Cells &&
      runtime.queries.has(ReadRenderedDocTableCellAlignmentQuery) && runtime.commands.has(FormatDocTableCellsCommand);
    return { label, ...this.availableActions(runtime, target.actions), formatting };
  }
}
