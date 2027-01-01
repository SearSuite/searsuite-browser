import { ToolbarHintAdapter } from '../ToolbarHintAdapter';
import { CloseOverlayCommand, OpenOverlayCommand, type OverlayPlugin } from '@searsuite/sear-render';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';

/** Registers passive feedback without competing for keyboard ownership. */
export class WebToolbarHint extends ToolbarHintAdapter {
  readonly #commands: PresentationCommandBus;
  readonly #key: string;
  #remove: (() => void) | undefined;

  public constructor(key: string, commands: PresentationCommandBus, overlays: OverlayPlugin, own: (release: () => void) => void) {
    super();
    this.#commands = commands;
    this.#key = key;
    own(overlays.register({
      key, priority: 0, passive: true,
      onClose: () => {
        const remove = this.#remove;
        this.#remove = undefined;
        remove?.();
      },
    }));
  }

  public show(remove: () => void): void {
    if (this.#remove) return;
    this.#commands.run(OpenOverlayCommand, this.#key);
    this.#remove = remove;
  }

  public close(): void {
    if (this.#remove) this.#commands.run(CloseOverlayCommand, { key: this.#key });
  }
}
