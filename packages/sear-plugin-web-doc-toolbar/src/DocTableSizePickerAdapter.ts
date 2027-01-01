import type { InsertDocTableInput } from '@searsuite/sear-assembly-doc';
import type { ToolbarPanelAdapter } from '@searsuite/sear-plugin-web-toolbar';

/** Selection stays local until the user accepts a table size. */
export abstract class DocTableSizePickerAdapter {
  public abstract close(): void;
  public abstract destroy(): void;
}

export type CreateDocTableSizePicker<Button, Target, Key> = (
  trigger: Button, panel: ToolbarPanelAdapter<Target, Key>, insert: (size: InsertDocTableInput) => void,
) => DocTableSizePickerAdapter;
