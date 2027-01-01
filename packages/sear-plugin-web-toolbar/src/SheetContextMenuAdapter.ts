import type { ActionDescriptor } from '@searsuite/sear-render';

export type SheetContextAction = (
  | { readonly label:
    | 'sheet.menu.copy'
    | 'sheet.menu.cut'
    | 'sheet.menu.paste'
    | 'sheet.menu.clear'
    | 'sheet.menu.hideRows'
    | 'sheet.menu.unhideRows'
    | 'sheet.menu.insertRows'
    | 'sheet.menu.deleteRows'
    | 'sheet.menu.hideColumns'
    | 'sheet.menu.unhideColumns'
    | 'sheet.menu.insertColumns'
    | 'sheet.menu.deleteColumns'
    | 'sheet.menu.format' }
  | { readonly descriptor: ActionDescriptor }
) & { readonly run: () => void };
/** Action menu for a cell or header position. */
export abstract class SheetContextMenuAdapter {
  public abstract open(x: number, y: number, actions: readonly SheetContextAction[]): void;
  public abstract close(): void;
  public abstract dispose(): void;
}
