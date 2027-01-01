import { SheetFreezeMenuAdapter } from '../SheetFreezeMenuAdapter';
import { type OverlayPlugin } from '@searsuite/sear-render';
import type { MenuOverlayAdapter } from '../MenuOverlayAdapter';
import { createWebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import { columnIndexToLabel } from '@searsuite/sear-foundation-utils';
import { type PresentationCommandBus, type SheetCommandBus } from '@searsuite/sear-assembly-commands';
import { SetSheetRowsFixedCommand, type FixedRowMatrix } from '@searsuite/sear-plugin-fixed-row';
import { SetSheetFreezeCommand, type SheetFreezeState } from '@searsuite/sear-plugin-freeze';
import { Platform } from '@searsuite/sear-foundation-platform';

import type { SheetFreezeSelection } from '../SheetFreezeMenuAdapter';

/** Web-only menu for the two independent freeze and fixed-row capabilities. */
export class WebSheetFreezeMenu extends SheetFreezeMenuAdapter<HTMLElement> {
  readonly #menu: MenuOverlayAdapter<HTMLElement>;

  public constructor(platform: Platform, presentation: PresentationCommandBus, overlays: OverlayPlugin,
    overlay?: MenuOverlayAdapter<HTMLElement>) {
    super();
    this.#menu = overlay ?? createWebToolbarSurfaces().createOverlay('sheet.freezeMenu', platform, presentation, overlays);
  }

  public open(
    anchor: HTMLElement,
    selection: SheetFreezeSelection,
    freeze: SheetFreezeState,
    fixedRows: FixedRowMatrix | null,
    commands: SheetCommandBus,
  ): void {
    this.close();
    const row = Math.max(selection.anchor[0], selection.focus[0]);
    const column = Math.max(selection.anchor[1], selection.focus[1]);
    const firstRow = Math.min(selection.anchor[0], selection.focus[0]);
    const firstColumn = Math.min(selection.anchor[1], selection.focus[1]);
    const entireRow = selection.sheetShape !== undefined && firstColumn === 0 && column === selection.sheetShape[1] - 1;
    const entireColumn = selection.sheetShape !== undefined && firstRow === 0 && row === selection.sheetShape[0] - 1;
    const allRows = selection.sheetShape !== undefined && selection.sheetShape[0] > 0 && row + 1 >= selection.sheetShape[0];
    const allColumns = selection.sheetShape !== undefined && selection.sheetShape[1] > 0 && column + 1 >= selection.sheetShape[1];
    const count = row - firstRow + 1;
    const hasFixedRow = Array.from({ length: count }, (_, index) => firstRow + index)
      .some((index) => fixedRows?.getItem(0, index) === true);
    const menu = document.createElement('div');
    menu.className = 'sear-freeze-menu';
    menu.setAttribute('role', 'menu');
    const add = (key: string, label: string, enabled: boolean, action: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.dataset['freezeAction'] = key;
      button.textContent = label;
      button.disabled = !enabled;
      button.addEventListener('click', () => { action(); this.close(); });
      menu.appendChild(button);
    };
    const canFreeze = commands.has(SetSheetFreezeCommand.id);
    if (!entireColumn || entireRow)
      add('rows', allRows ? 'Cannot freeze all rows' : row === 0 ? 'Freeze top row' : `Freeze through row ${row + 1}`, canFreeze && !allRows,
        () => commands.run(SetSheetFreezeCommand, { rows: row + 1, columns: freeze.columns }));
    else if (allRows) add('rows-limit', 'Cannot freeze all rows', false, () => void 0);
    if (!entireRow || entireColumn)
      add('columns', allColumns ? 'Cannot freeze all columns' : column === 0 ? 'Freeze first column' : `Freeze through column ${columnIndexToLabel(column)}`, canFreeze && !allColumns,
        () => commands.run(SetSheetFreezeCommand, { rows: freeze.rows, columns: column + 1 }));
    else if (allColumns) add('columns-limit', 'Cannot freeze all columns', false, () => void 0);
    if (!entireRow && !entireColumn)
      add('both', allRows || allColumns ? 'Cannot freeze through the current row and column' : `Freeze through row ${row + 1} and column ${columnIndexToLabel(column)}`, canFreeze && !allRows && !allColumns,
        () => commands.run(SetSheetFreezeCommand, { rows: row + 1, columns: column + 1 }));
    add('clear', 'Unfreeze rows and columns', canFreeze && (freeze.rows > 0 || freeze.columns > 0),
      () => commands.run(SetSheetFreezeCommand, { rows: 0, columns: 0 }));
    const divider = document.createElement('div');
    divider.className = 'sear-freeze-menu__divider';
    divider.setAttribute('role', 'separator');
    menu.appendChild(divider);
    const canFix = commands.has(SetSheetRowsFixedCommand.id);
    if (!entireColumn || entireRow) {
      add('fix', 'Pin selected rows to top', canFix,
        () => commands.run(SetSheetRowsFixedCommand, { index: firstRow, count, fixed: true }));
      add('unfix', 'Unpin rows', canFix && hasFixedRow,
        () => commands.run(SetSheetRowsFixedCommand, { index: firstRow, count, fixed: false }));
    }

    this.#menu.open(menu, anchor);
  }

  public close(): void {
    this.#menu.close();
  }

  public dispose(): void {
    this.#menu.dispose();
  }
}
