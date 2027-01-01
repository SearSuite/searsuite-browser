import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { Platform, PlatformEventName } from '@searsuite/sear-foundation-platform';
import { RenderContext } from '@searsuite/sear-render-context';

import { PointerCapture, type PointerCaptureHandlers, type PointerCapturePoint } from '@searsuite/sear-render-input';

interface WebPointerEventSource {
  readonly clientX: number;
  readonly clientY: number;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
}

interface PointerCaptureSession {
  readonly id: symbol;
  readonly disposers: readonly (() => void)[];
}

/** Browser pointer capture adapter that emits render-root view coordinates. */
@Injectable()
export class WebPointerCapture extends PointerCapture {
  readonly #renderContext: RenderContext;
  readonly #platform: Platform;
  readonly #eventTarget: unknown;

  /** DI token for the host-wide event source, normally `document`. */
  public static readonly eventTargetSymbol: symbol = Symbol.for('WebPointerCapture.EventTarget');

  #session: PointerCaptureSession | null = null;

  /** Creates one editor-local browser pointer capture adapter. */
  public constructor(
    @Inject(RenderContext.symbol)
    renderContext: RenderContext,
    @Inject(Platform.symbol)
    platform: Platform,
    @Inject(WebPointerCapture.eventTargetSymbol)
    eventTarget: unknown,
  ) {
    super();
    this.#renderContext = renderContext;
    this.#platform = platform;
    this.#eventTarget = eventTarget;
  }

  public override listenStart(listener: (point: PointerCapturePoint, pointerId: number) => boolean): () => void {
    const root = this.#renderContext.getRoot() as HTMLElement | SVGElement;
    return this.#platform.addEventListener(root, 'pointerdown', (event) => {
      const pointer = event as PointerEvent;
      if (pointer.button !== 0 || pointer.defaultPrevented) return;
      root.focus?.({ preventScroll: true });
      if (listener(this.#readPoint(pointer), pointer.pointerId)) pointer.preventDefault();
    });
  }

  /** @inheritdoc */
  public override start(handlers: PointerCaptureHandlers): () => void {
    this.stop();
    const id = Symbol('PointerCaptureSession');
    const { pointerId } = handlers;
    const root = this.#renderContext.getRoot() as Element;
    const disposers: (() => void)[] = [];
    this.#session = { id, disposers };
    const accepts = (event: unknown) => this.#session?.id === id &&
      (pointerId === undefined || (event as PointerEvent).pointerId === pointerId);
    const cancel = (event: unknown) => {
      if (!accepts(event)) return;
      this.#stopSession(id);
      handlers.onCancel?.();
    };
    try {
      if (pointerId !== undefined && root.setPointerCapture) {
        root.setPointerCapture(pointerId);
        disposers.push(() => {
          if (root.hasPointerCapture(pointerId)) root.releasePointerCapture(pointerId);
        });
        disposers.push(this.#platform.addEventListener(root, 'lostpointercapture', cancel));
      }
      const move = pointerId === undefined ? PlatformEventName.MouseMove : 'pointermove';
      const up = pointerId === undefined ? PlatformEventName.MouseUp : 'pointerup';
      if (handlers.onMove) {
        // An embedded editor can consume movement at the target. Remember its coordinates
        // before dispatch but only forward unconsumed movement during bubbling.
        let last: WebPointerEventSource | undefined;
        disposers.push(this.#platform.addEventListener(this.#eventTarget, move, (event) => {
          if (!accepts(event)) return;
          const { clientX, clientY, shiftKey, altKey } = event as MouseEvent;
          last = { clientX, clientY, shiftKey, altKey };
        }, { capture: true }));
        disposers.push(this.#platform.addEventListener(this.#eventTarget, move, (event) => {
          if (accepts(event)) handlers.onMove?.(this.#readPoint(event));
        }));
        // A stationary pointer will not emit another move when a resize constraint changes.
        const modifiers = (event: unknown) => {
          if (this.#session?.id !== id || !last) return;
          const key = event as KeyboardEvent;
          if (key.key !== 'Alt' && key.key !== 'Shift') return;
          if (!!last.shiftKey === key.shiftKey && !!last.altKey === key.altKey) return;
          last = { ...last, shiftKey: key.shiftKey, altKey: key.altKey };
          handlers.onMove?.(this.#readPoint(last));
        };
        disposers.push(this.#platform.addEventListener(this.#eventTarget, 'keydown', modifiers, { capture: true }));
        disposers.push(this.#platform.addEventListener(this.#eventTarget, 'keyup', modifiers, { capture: true }));
      }
      disposers.push(this.#platform.addEventListener(this.#eventTarget, up, (event) => {
        if (!accepts(event)) return;
        const mouse = event as MouseEvent;
        if (pointerId === undefined && mouse.button !== 0 && (mouse.buttons & 1)) return;
        this.#stopSession(id);
        handlers.onRelease(this.#readPoint(event));
      }));
      if (handlers.onCancel || pointerId !== undefined)
        disposers.push(this.#platform.addEventListener(this.#eventTarget, 'pointercancel', cancel));
      return () => this.#stopSession(id);
    } catch (error) {
      this.#stopSession(id);
      throw error;
    }
  }

  /** @inheritdoc */
  public override stop(): void {
    if (this.#session) this.#stopSession(this.#session.id);
  }

  #stopSession(id: symbol): void {
    const session = this.#session;
    if (!session || session.id !== id) return;
    this.#session = null;
    for (let index = session.disposers.length - 1; index >= 0; index--) {
      try {
        session.disposers[index]();
      } catch (error) {
        this.#platform.warn('Pointer capture cleanup failed.', error);
      }
    }
  }

  #readPoint(event: unknown): PointerCapturePoint {
    const pointer = event as WebPointerEventSource;
    const bounds = this.#platform.readViewOffset(this.#renderContext.getRoot());
    return {
      ...(pointer.shiftKey ? { shiftKey: true } : {}),
      ...(pointer.altKey ? { altKey: true } : {}),
      view: {
        x: pointer.clientX - bounds.x,
        y: pointer.clientY - bounds.y,
      },
    };
  }
}
