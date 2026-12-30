import { resolveWebDocKey } from "./WebDocKeymap";
import { Inject, Injectable } from "@searsuite/sear-foundation-di";
import { KeyboardRouter } from "@searsuite/sear-render-input";

/**
 * Browser implementation of `KeyboardRouter`.
 *
 * Attaches a `keydown` listener to the injected `EventTarget` in the **capture
 * phase** so that keyboard shortcuts are intercepted before any bubbling-phase
 * handler can act on them, and – critically – regardless of which DOM element
 * holds editor focus at the time. Native host form controls retain their own keys. This means shortcuts like Ctrl+A remain functional
 * even after a canvas click has shifted browser focus away from the hidden
 * `<input>` used for IME composition.
 *
 * The `EventTarget` (typically `document`) is injected via DI using
 * `WebKeyboardRouter.eventTargetSymbol`, keeping this class free of hard-coded
 * browser globals and making it straightforward to test with a stub.
 *
 * The listener is active only between `startListener()` / `stopListener()`.
 */
@Injectable()
export class WebKeyboardRouter extends KeyboardRouter {
  readonly #eventTarget: EventTarget;

  /** DI token for the keyboard event source, normally `document`. */
  public static readonly eventTargetSymbol: symbol = Symbol.for(
    "WebKeyboardRouter.EventTarget"
  );

  readonly #boundHandleKeyDown: EventListener;
  readonly #onRelease: EventListener = (event) => {
    if (event.type === 'blur') this.emitShortcut({ key: '', release: 'blur' });
    else {
      const { key, code } = event as KeyboardEvent;
      this.emitShortcut({ key, code, release: 'keyup' });
    }
  };
  readonly #boundHandleUnhandledEscape: EventListener;

  /** Creates a WebKeyboardRouter instance. */
  constructor(
    @Inject(WebKeyboardRouter.eventTargetSymbol)
    eventTarget: EventTarget
  ) {
    super();
    this.#eventTarget = eventTarget;
    this.#boundHandleKeyDown = this.#handleKeyDown.bind(this) as EventListener;
    this.#boundHandleUnhandledEscape = this.#handleUnhandledEscape.bind(
      this
    ) as EventListener;
  }

  // ── Lifecycle state ──────────────────────────────────────────────────────

  #isListening: boolean = false;

  // ── Lifecycle ────────────────────────────────────────────────────────────

  /** @inheritdoc */
  public override startListener(): void {
    if (this.#isListening) return;
    this.#isListening = true;
    this.#eventTarget.addEventListener("keyup", this.#onRelease, true);
    this.#eventTarget.addEventListener("blur", this.#onRelease);
    this.#eventTarget.addEventListener(
      "keydown",
      this.#boundHandleKeyDown,
      true
    );
    this.#eventTarget.addEventListener(
      "keydown",
      this.#boundHandleUnhandledEscape
    );
  }

  /** @inheritdoc */
  public override stopListener(): void {
    this.#isListening = false;
    this.#eventTarget.removeEventListener("keyup", this.#onRelease, true);
    this.#eventTarget.removeEventListener("blur", this.#onRelease);
    this.#eventTarget.removeEventListener(
      "keydown",
      this.#boundHandleKeyDown,
      true
    );
    this.#eventTarget.removeEventListener(
      "keydown",
      this.#boundHandleUnhandledEscape
    );
  }

  #handleUnhandledEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (this.emitShortcut({ key: event.key, fallback: true })) event.preventDefault();
  }

  #handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.id !== 'searTextInput' &&
      target.closest('input,textarea,select,button,[contenteditable="true"]')
    ) return;
    const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
    const macOS = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
    const handled = this.emitShortcut({
      key, code, ctrlKey, metaKey, altKey, shiftKey, repeat,
      text: resolveWebDocKey(event, macOS),
    });
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
}
