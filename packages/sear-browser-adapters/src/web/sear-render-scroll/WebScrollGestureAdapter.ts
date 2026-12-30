import { Injectable } from '@searsuite/sear-foundation-di';
import { ScrollGestureAdapter, ScrollUnit, type ScrollIntent } from '@searsuite/sear-render-scroll';

/** Distinguishes Chromium trackpad pinches from physical Control + wheel gestures. */
@Injectable()
export class WebScrollGestureAdapter extends ScrollGestureAdapter {
  #controlPressed = false;

  public mount(target: unknown): () => void {
    const view = (target as Element).ownerDocument?.defaultView;
    const track = (event: KeyboardEvent) => { this.#controlPressed = event.ctrlKey; };
    const reset = () => { this.#controlPressed = false; };
    view?.addEventListener('keydown', track, true);
    view?.addEventListener('keyup', track, true);
    view?.addEventListener('blur', reset);
    return () => {
      view?.removeEventListener('keydown', track, true);
      view?.removeEventListener('keyup', track, true);
      view?.removeEventListener('blur', reset);
      reset();
    };
  }

  public pinchScale(input: ScrollIntent): number | undefined {
    if (!input.ctrlKey || this.#controlPressed || input.metaKey || input.unit !== ScrollUnit.Pixel) return undefined;
    return Math.exp(-input.deltaY / 100);
  }
}
