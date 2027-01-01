import type { SheetPointerPosition } from '@searsuite/sear-render';
import type { PointerPlugin } from '@searsuite/sear-render-cursor';

/** Routes a projected filter target to its owning column. */
export abstract class SheetFilterHeaderBindingAdapter {
  public abstract bind(pointer: PointerPlugin<SheetPointerPosition>, openColumn: (column: number) => boolean): () => void;
}
