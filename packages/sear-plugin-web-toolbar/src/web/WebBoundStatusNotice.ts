import { StatusNoticeAdapter } from '../StatusNoticeAdapter';
import type { ToolbarHintAdapter } from '../ToolbarHintAdapter';

/** Couples a passive overlay to one notice without letting a replaced timer close the next message. */
export class WebBoundStatusNotice<Context> extends StatusNoticeAdapter<Context> {
  readonly #hint: ToolbarHintAdapter;
  readonly #view: StatusNoticeAdapter<Context>;
  #revision = 0;
  #disposed = false;

  public constructor(hint: ToolbarHintAdapter, view: StatusNoticeAdapter<Context>) {
    super();
    this.#hint = hint;
    this.#view = view;
  }

  public show(context: Context, text: string, expire?: () => void): void {
    if (this.#disposed) return;
    const revision = ++this.#revision;
    this.#hint.show(() => {
      this.#revision++;
      this.#view.close();
    });
    this.#view.show(context, text, () => {
      if (revision !== this.#revision || this.#disposed) return;
      this.close();
      expire?.();
    });
  }

  public close(): void { this.#hint.close(); }

  public dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.close();
  }
}
