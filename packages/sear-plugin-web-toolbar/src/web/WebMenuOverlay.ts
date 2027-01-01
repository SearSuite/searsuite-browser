import { MenuOverlayAdapter } from '../MenuOverlayAdapter';
import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { type Platform } from '@searsuite/sear-foundation-platform';
import { CancelOverlayCommand, CloseOverlayCommand, OpenOverlayCommand, type OverlayPlugin, placeOverlay } from '@searsuite/sear-render';

/** Native panel mounting and hit containment. The editor owns priority, cancellation and focus arbitration. */
export class WebMenuOverlay extends MenuOverlayAdapter<HTMLElement> {
  readonly #key: string;
  readonly #platform: Platform;
  readonly #commands: PresentationCommandBus;
  readonly #overlays: OverlayPlugin;
  readonly #release: () => void;
  #root: HTMLElement | undefined;
  #trigger: HTMLElement | undefined;
  #focus: WeakRef<HTMLElement> | undefined;
  #focusTimer: number | undefined;
  #outside: (() => void) | undefined;

  public constructor(key: string, platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin) {
    super();
    this.#key = key;
    this.#platform = platform;
    this.#commands = commands;
    this.#overlays = overlays;
    this.#release = overlays.register({
      key, priority: 100,
      onClose: () => this.#remove(),
      restoreFocus: () => {
        const target = this.#focus?.deref();
        if (target?.isConnected) target.focus({ preventScroll: true });
      },
    });
  }

  public get trigger(): HTMLElement | undefined {
    return this.#trigger;
  }

  /** Mounts a menu at a control or a point in the native viewport. */
  public open(menu: HTMLElement, anchor: HTMLElement | { x: number; y: number }): void {
    this.close();
    const document = menu.ownerDocument;
    const view = document.defaultView!;
    this.#trigger = anchor instanceof HTMLElement ? anchor : undefined;
    const target = this.#trigger ?? document.activeElement;
    this.#focus = target instanceof HTMLElement ? new WeakRef(target) : undefined;
    document.body.appendChild(menu);
    const point = placeOverlay(
      anchor instanceof HTMLElement ? anchor.getBoundingClientRect() : { ...anchor, width: 0, height: 0 },
      { width: menu.offsetWidth, height: menu.offsetHeight },
      { width: view.innerWidth, height: view.innerHeight },
      this.#trigger ? {} : { gap: 0, inset: 4 },
    );
    menu.style.left = String(point.x) + 'px';
    menu.style.top = String(point.y) + 'px';
    this.#root = menu;
    this.#commands.run(OpenOverlayCommand, this.#key);
    this.#outside = this.#platform.addEventListener(document, 'pointerdown', (event) => {
      const target = (event as Event).target as Node;
      if (this.#overlays.active === this.#key && !menu.contains(target) && !this.#trigger?.contains(target)) this.close();
    });
    menu.addEventListener('keydown', this.#navigate);
    const first = menu.querySelector<HTMLButtonElement>('button:not(:disabled)');
    const focus = () => {
      if (this.#root === menu && this.#overlays.active === this.#key) first?.focus({ preventScroll: true });
    };
    focus();
    // A native contextmenu event can reclaim focus after dispatch.
    if (!this.#trigger) {
      this.#focusTimer = this.#platform.setTimeout(() => {
        this.#focusTimer = undefined;
        focus();
      }, 0);
    }
  }

  public close(restoreFocus = false): void {
    if (this.#root) this.#commands.run(CloseOverlayCommand, { key: this.#key, restoreFocus });
  }

  public dispose(): void {
    this.#release();
    this.#focus = undefined;
  }

  readonly #navigate = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !this.#root || this.#overlays.active !== this.#key) return;
    if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
      if (this.#commands.run(CancelOverlayCommand, this.#key).result) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = Array.from(this.#root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const index = items.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  };

  #remove(): void {
    if (this.#focusTimer !== undefined) this.#platform.clearTimeout(this.#focusTimer);
    this.#focusTimer = undefined;
    this.#outside?.();
    this.#outside = undefined;
    this.#root?.removeEventListener('keydown', this.#navigate);
    this.#root?.remove();
    this.#root = undefined;
    this.#trigger = undefined;
  }
}
