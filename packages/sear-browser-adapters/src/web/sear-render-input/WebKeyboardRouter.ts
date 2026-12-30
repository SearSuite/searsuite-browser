import { resolveWebDocKey } from "./WebDocKeymap";
import { Inject, Injectable } from "@searsuite/sear-foundation-di";
import { KeyboardRouter, TextInput } from "@searsuite/sear-render-input";
import { Scroller } from "@searsuite/sear-render-scroll";

// A programmatic selection may leave focus on body. Count listeners without retaining
// editors or guessing an owner when presentations share the same document.
const documentListenerCounts = new WeakMap<Document, number>();

/**
 * Browser implementation of `KeyboardRouter`.
 *
 * A shared document delivers keys only to the presentation owning the event's input
 * or surface. Native host controls retain their own keys.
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
  readonly #input: TextInput | undefined;
  readonly #surface: Element | undefined;
  readonly #document: Document | undefined;

  /** DI token for the keyboard event source, normally `document`. */
  public static readonly eventTargetSymbol: symbol = Symbol.for(
    "WebKeyboardRouter.EventTarget"
  );

  readonly #held = new Set<string>();
  readonly #boundHandleKeyDown: EventListener;
  readonly #onRelease: EventListener = (event) => {
    if (!this.#held.size) return;
    if (event.type === 'blur') {
      this.#held.clear();
      this.emitShortcut({ key: '', release: 'blur' });
      return;
    }
    const { key, code } = event as KeyboardEvent;
    if (this.#held.delete(code || key)) this.emitShortcut({ key, code, release: 'keyup' });
  };
  readonly #boundHandleUnhandledEscape: EventListener;

  /** Creates a WebKeyboardRouter instance. */
  constructor(
    @Inject(WebKeyboardRouter.eventTargetSymbol)
    eventTarget: EventTarget,
    @Inject(TextInput.symbol, { optional: true }) input?: TextInput,
    @Inject(Scroller.ContainerSymbol, { optional: true }) surface?: Element,
  ) {
    super();
    this.#eventTarget = eventTarget;
    this.#input = input;
    this.#surface = surface;
    this.#document = surface?.ownerDocument;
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
    if (this.#document) {
      const count = documentListenerCounts.get(this.#document) ?? 0;
      documentListenerCounts.set(this.#document, count + 1);
    }
    (this.#document ?? this.#eventTarget).addEventListener("keyup", this.#onRelease, true);
    this.#document?.defaultView?.addEventListener("blur", this.#onRelease);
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
    if (!this.#isListening) return;
    this.#isListening = false;
    if (this.#document) {
      const count = documentListenerCounts.get(this.#document) ?? 0;
      if (count <= 1) documentListenerCounts.delete(this.#document);
      else documentListenerCounts.set(this.#document, count - 1);
    }
    this.#held.clear();
    (this.#document ?? this.#eventTarget).removeEventListener("keyup", this.#onRelease, true);
    this.#document?.defaultView?.removeEventListener("blur", this.#onRelease);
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

  #ownsEvent(event: KeyboardEvent): boolean {
    const surface = this.#surface;
    if (!surface) return true;
    const doc = surface.ownerDocument;
    const target = event.target === doc || event.target === doc.body ? doc.activeElement : event.target;
    if (target === doc.body) {
      return !doc.body.isContentEditable && surface.isConnected && documentListenerCounts.get(doc) === 1;
    }
    if (this.#input?.owns(target)) return true;
    if (this.#isNativeControl(target)) return false;
    if (target instanceof Node && surface.contains(target)) return true;
    const proxyId = surface.getAttribute('data-sear-grid-proxy');
    return !!proxyId && target instanceof Node && !!doc.getElementById(proxyId)?.contains(target);
  }

  #isNativeControl(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest(
      'input,textarea,select,button,a[href],[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]',
    );
  }

  #handleUnhandledEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229 || !this.#ownsEvent(event)) return;
    if (this.emitShortcut({ key: event.key, fallback: true })) event.preventDefault();
  }

  #handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || !this.#ownsEvent(event)) return;
    const target = event.target;
    if (!this.#surface && !this.#input?.owns(target) && this.#isNativeControl(target)) return;
    const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
    const macOS = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
    const handled = this.emitShortcut({
      key, code, ctrlKey, metaKey, altKey, shiftKey, repeat,
      text: resolveWebDocKey(event, macOS),
    });
    if (handled) {
      // The shortcut may have disposed this router by switching sheets.
      if (this.#isListening) this.#held.add(code || key);
      event.preventDefault();
      event.stopPropagation();
    }
  }
}
