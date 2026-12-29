import { Injectable } from '@searsuite/sear-foundation-di';
import { BaseBookNavigationView, type BaseBookNavigationFrame } from '@searsuite/sear-assembly-setup';
import { FixBoxNode, LabelNode, type NodeProperties, type RenderNode } from '@searsuite/sear-render-node';

type Shape = RenderNode<NodeProperties>;
interface VisibleNode {
  readonly inputs: readonly unknown[];
  readonly node: Shape;
}

/** Projects Web navigation styles into an ordered scene, retaining only the last visible slice. */
@Injectable()
export class WebBaseBookNavigationView extends BaseBookNavigationView {
  #visible = new Map<string, VisibleNode>();

  public render(frame: BaseBookNavigationFrame): readonly Shape[] {
    const { width, height, empty, rows, thumb, header, line, padding } = frame;
    const next = new Map<string, VisibleNode>();
    const nodes: Shape[] = [];
    const body = { x: 0, y: header, width, height: Math.max(0, height - header) };
    // Retain only mounted nodes. A re-entering row must never reuse a node disposed by the scene.
    const retain = (key: string, inputs: readonly unknown[], create: () => Shape) => {
      const previous = this.#visible.get(key);
      const entry = previous && inputs.every((value, index) => value === previous.inputs[index])
        ? previous
        : { inputs, node: create() };
      next.set(key, entry);
      nodes.push(entry.node);
    };
    const box = (nodeKey: string, x: number, y: number, w: number, h: number, fill: string, clipped = false) => {
      if (w <= 0 || h <= 0) return;
      const rect = { x, y, width: w, height: h };
      const overlayClipRect = clipped ? body : undefined;
      retain(nodeKey, [x, y, w, h, fill, width, height, header], () =>
        new FixBoxNode<NodeProperties>(rect, { nodeKey, fill, strokeInside: true, skipHit: true, overlayClipRect }));
    };
    const label = (nodeKey: string, text: string, x: number, y: number, font: string, textColor: string, title = false) => {
      const rect = { x, y, width: width - x - 15, height: title ? header : line };
      if (rect.width <= 0) return;
      const overlayClipRect = title ? undefined : body;
      retain(nodeKey, [x, y, text, font, textColor, width, height, header, line], () =>
        new LabelNode(rect, { nodeKey, text, font, textColor, baseline: rect.height / 2 + 5, overlayClipRect }));
    };

    box('base:background', 0, 0, width, height, '#f6f8fb');
    box('base:divider', width - 1, 0, 1, height, '#dce1ea');
    label('base:title', 'Tables', 16, 0, '600 14px sans-serif', '#202938', true);
    if (body.height > 0) {
      if (empty) label('base:empty', 'No tables', 16, header - 1, '13px sans-serif', '#687588');
      for (const row of rows) {
        const { tableId, viewId, top, selected, hovered, active, name } = row;
        const key = JSON.stringify([tableId, viewId]);
        const table = viewId === undefined;
        const ink = selected ? '#2359ba' : active || table ? '#26344a' : '#566379';
        if (selected || hovered)
          box(key + ':background', padding, top + 1, width - 2 * padding, line - 2, selected ? '#dfeaff' : '#e9edf5', true);
        if (selected) box(key + ':selection', padding, top + 6, 3, 20, '#316ad5', true);
        label(key + ':name', name, table ? 16 : 32, top, table ? '600 13px sans-serif' : '13px sans-serif', ink);
      }
      if (thumb) box('base:scrollbar', width - 5, thumb.top, 3, thumb.height, '#aeb9cc', true);
    }
    this.#visible = next;
    return nodes;
  }
}
