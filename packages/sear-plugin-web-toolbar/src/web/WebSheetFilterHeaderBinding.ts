import { SheetFilterHeaderBindingAdapter } from '../SheetFilterHeaderBindingAdapter';
import { SheetFilterHeaderTargetKey, type SheetPointerPosition } from '@searsuite/sear-render';
import { type PointerPlugin } from '@searsuite/sear-render-cursor';

/** Activate the filter button only when the Sheet's projected header target won the hit test. */
export function bindWebSheetFilterHeader(
  pointer: PointerPlugin<SheetPointerPosition>,
  openColumn: (column: number) => boolean,
): () => void {
  return pointer.registerInput({
    key: 'sheet.toolbar.filterHeader', priority: 100, kind: 'down', target: SheetFilterHeaderTargetKey,
    handle: ({ button }, hit) => button === 0 && !!hit &&
      openColumn((hit.value as { readonly column: number }).column),
  });
}

export class WebSheetFilterHeaderBinding extends SheetFilterHeaderBindingAdapter {
  public bind(...args: Parameters<typeof bindWebSheetFilterHeader>): () => void {
    return bindWebSheetFilterHeader(...args);
  }
}
