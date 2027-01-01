import { StatusNoticeAdapter } from '../StatusNoticeAdapter';
import type { Platform } from '@searsuite/sear-foundation-platform';

/** One transient status element, owned by its control even when no editor is mounted. */
export class WebStatusNotice extends StatusNoticeAdapter<Document> {
  readonly #platform: Platform;
  readonly #className: string;
  #element: HTMLElement | undefined;
  #timer: ReturnType<Platform['setTimeout']> | undefined;

  /** Uses the supplied platform for timers and the CSS class for each status element. */
  public constructor(platform: Platform, className: string) {
    super();
    this.#platform = platform;
    this.#className = className;
  }

  /** Replaces this control's message and calls the expiry handler after two seconds. By default the notice closes itself. */
  public show(document: Document, text: string, expire: () => void = () => this.close()): void {
    this.close();
    const element = document.createElement('div');
    element.className = this.#className;
    element.setAttribute('role', 'status');
    element.textContent = text;
    document.body.append(element);
    this.#element = element;
    this.#timer = this.#platform.setTimeout(() => {
      if (this.#element === element) expire();
    }, 2000);
  }

  /** Cancels the current timer and removes this notice without running its expiry handler. */
  public close(): void {
    if (this.#timer !== undefined) this.#platform.clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#element?.remove();
    this.#element = undefined;
  }
}
