import { ToolbarDialogAdapter, type ToolbarDialogOptions } from '../ToolbarDialogAdapter';
import type { ToolbarPanelAdapter } from '../ToolbarPanelAdapter';
import type { ShortcutPlugin } from '@searsuite/sear-render-input';

/** A dialog delegates cancellation to its registered overlay. */
export class WebToolbarDialog extends ToolbarDialogAdapter<HTMLElement> {
  readonly #panel: ToolbarPanelAdapter<HTMLElement, KeyboardEvent>;
  readonly #shortcuts: ShortcutPlugin;
  readonly #buttonShortcuts: readonly string[];
  #dismiss: (() => void) | undefined;

  public constructor(panel: ToolbarPanelAdapter<HTMLElement, KeyboardEvent>, shortcuts: ShortcutPlugin, buttonShortcuts: readonly string[]) {
    super();
    this.#panel = panel;
    this.#shortcuts = shortcuts;
    this.#buttonShortcuts = buttonShortcuts;
  }

  public mount(root: HTMLElement, cancel: () => void, options?: ToolbarDialogOptions): void {
    this.close();
    const panel = this.#panel, shortcuts = this.#shortcuts, buttonShortcuts = this.#buttonShortcuts;
    const onKey = (event: KeyboardEvent) => {
      // A modeless inspector leaves Escape to its selector. In a modal dialog
      // an unconsumed Escape from the initially focused selector cancels the dialog.
      if (options?.nonModal && event.target instanceof HTMLSelectElement) return;
      if (event.key === 'Escape') return panel.handleEscape(event);
      if (!panel.active || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        !buttonShortcuts.includes(event.key) || !(event.target instanceof HTMLButtonElement) ||
        root.ownerDocument.activeElement !== event.target) return;
      const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
      if (!shortcuts.dispatch({ key, code, ctrlKey, metaKey, altKey, shiftKey, repeat, fallback: true })) return;
      event.preventDefault();
      event.stopPropagation();
    };
    root.addEventListener('keydown', onKey);
    this.#dismiss = cancel;
    panel.open(() => {
      root.removeEventListener('keydown', onKey);
      const dismiss = this.#dismiss;
      this.#dismiss = undefined;
      dismiss?.();
    }, options?.restoreFocus ?? (() => {}), options?.nonModal ? root : undefined);
  }

  public close(restoreFocus = false): void {
    this.#dismiss = undefined;
    this.#panel.close(restoreFocus);
  }
}
