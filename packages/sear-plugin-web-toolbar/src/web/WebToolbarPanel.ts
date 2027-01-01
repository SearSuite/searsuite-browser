import { ToolbarPanelAdapter } from '../ToolbarPanelAdapter';
import { CloseOverlayCommand, OpenOverlayCommand, type OverlayPlugin } from '@searsuite/sear-render';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { ShortcutPlugin } from '@searsuite/sear-render-input';

/** A modeless root owns fallback shortcuts only while it contains focus. */
export class WebToolbarPanel extends ToolbarPanelAdapter<HTMLElement, KeyboardEvent> {
  readonly #commands: PresentationCommandBus;
  readonly #overlays: OverlayPlugin;
  readonly #shortcuts: ShortcutPlugin;
  readonly #key: string;
  #remove: (() => void) | undefined;
  #restore: (() => void) | undefined;
  #root: HTMLElement | undefined;

  public constructor(key: string, commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin,
    own: (release: () => void) => void) {
    super();
    this.#commands = commands;
    this.#overlays = overlays;
    this.#shortcuts = shortcuts;
    this.#key = key;
    own(overlays.register({
      key, priority: 100,
      ownsFocus: () => !this.#root || this.#root.contains(this.#root.ownerDocument.activeElement),
      onClose: () => {
        const remove = this.#remove;
        this.#remove = undefined;
        this.#root = undefined;
        remove?.();
      },
      restoreFocus: () => {
        const restore = this.#restore;
        this.#restore = undefined;
        restore?.();
      },
    }));
  }

  public get active(): boolean { return this.#overlays.active === this.#key; }

  public handleEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229 || !this.active) return;
    if (!this.#shortcuts.dispatch({ key: event.key, fallback: true })) return;
    event.preventDefault();
    event.stopPropagation();
  }

  public open(remove: () => void, restoreFocus: () => void, focusWithin?: HTMLElement): void {
    this.close();
    this.#commands.run(OpenOverlayCommand, this.#key);
    this.#remove = remove;
    this.#restore = restoreFocus;
    this.#root = focusWithin;
  }

  public close(restoreFocus = false): void {
    if (this.#remove) this.#commands.run(CloseOverlayCommand, { key: this.#key, restoreFocus });
    this.#restore = undefined;
  }
}
