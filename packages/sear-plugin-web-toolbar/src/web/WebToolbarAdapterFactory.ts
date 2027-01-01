import type { SheetCommandBus } from '@searsuite/sear-assembly-commands';
import type { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import type { TextInput } from '@searsuite/sear-render-input';
import { ToolbarAdapterFactory } from '../ToolbarAdapterFactory';
import type { WebToolbarHint } from './WebToolbarBindings';
import { WebCellNumberFormatDialog } from './WebCellNumberFormatDialog';
import { WebFormulaAssistPopover } from './WebFormulaAssistPopover';
import { WebSheetDeleteCellsDialog } from './WebSheetDeleteCellsDialog';
import { WebSheetGoToDialog } from './WebSheetGoToDialog';
import { WebSheetHyperlinkDialog } from './WebSheetHyperlinkDialog';

/** Default controls for a mounted Web toolbar. Resolve its root after the sheet surface mounts. */
export class WebToolbarAdapterFactory extends ToolbarAdapterFactory {
  readonly #hint: WebToolbarHint;
  readonly #root: () => unknown;
  readonly #input: TextInput | undefined;

  public constructor(hint: WebToolbarHint, root: () => unknown, input?: TextInput) {
    super();
    this.#hint = hint;
    this.#root = root;
    this.#input = input;
  }

  public createCellFormat(): ReturnType<ToolbarAdapterFactory['createCellFormat']> { return new WebCellNumberFormatDialog(); }
  public createDeleteCells(): ReturnType<ToolbarAdapterFactory['createDeleteCells']> { return new WebSheetDeleteCellsDialog(); }
  public createGoTo(): ReturnType<ToolbarAdapterFactory['createGoTo']> { return new WebSheetGoToDialog(); }
  public createHyperlink(): ReturnType<ToolbarAdapterFactory['createHyperlink']> { return new WebSheetHyperlinkDialog(); }

  public createFormulaAssist(observations: ObservationRegistry, commands: SheetCommandBus): ReturnType<ToolbarAdapterFactory['createFormulaAssist']> {
    const root = this.#root();
    return root instanceof Element ? new WebFormulaAssistPopover(this.#hint, observations, commands, root, 'zh', this.#input) : null;
  }
}

export function createToolbarAdapters(hint: WebToolbarHint, root: () => unknown, input?: TextInput): ToolbarAdapterFactory {
  return new WebToolbarAdapterFactory(hint, root, input);
}
