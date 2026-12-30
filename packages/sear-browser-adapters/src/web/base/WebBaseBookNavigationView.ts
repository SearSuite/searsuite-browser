import { I18nPlugin, ThemePlugin } from '@searsuite/sear-render';
import { Inject, Injectable } from '@searsuite/sear-foundation-di';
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
  readonly #theme: ThemePlugin;
  readonly #i18n: I18nPlugin;
  readonly #releaseTheme: () => void;
  readonly #releaseMessages: () => void;

  public constructor(
    @Inject(ThemePlugin.symbol) theme: ThemePlugin,
    @Inject(I18nPlugin.symbol) i18n: I18nPlugin,
  ) {
    super();
    this.#theme = theme;
    this.#i18n = i18n;
    const key = BaseBookNavigationView.symbol;
    this.#releaseTheme = theme.register({ key, priority: 0, tokens: {
      'base.navigation.background': '#f6f8fb', 'base.navigation.divider': '#dce1ea',
      'base.navigation.empty': '#687588', 'base.navigation.selected': '#2359ba',
      'base.navigation.active': '#26344a', 'base.navigation.text': '#566379',
      'selection.fill': '#dfeaff', 'selection.stroke': '#316ad5',
      'base.navigation.hover': '#e9edf5', 'base.navigation.thumb': '#aeb9cc',
    } });
    this.#releaseMessages = i18n.register({ key, priority: 0, messages: {
      en: { 'base.navigation.empty': 'No tables' },
      zh: { 'base.navigation.empty': '暂无数据表' },
    } });
  }

  /** Release the navigation palette and messages with this editor's container. */
  public dispose(): void {
    this.#releaseMessages();
    this.#releaseTheme();
    this.#visible.clear();
  }

  public render(frame: BaseBookNavigationFrame): readonly Shape[] {
    const { width, height, empty, rows, thumb, line, padding } = frame;
    const next = new Map<string, VisibleNode>();
    const nodes: Shape[] = [];
    // Retain only mounted nodes. A re-entering row must never reuse a node disposed by the scene.
    const retain = (key: string, inputs: readonly unknown[], create: () => Shape) => {
      const previous = this.#visible.get(key);
      const entry = previous && inputs.every((value, index) => value === previous.inputs[index])
        ? previous
        : { inputs, node: create() };
      next.set(key, entry);
      nodes.push(entry.node);
    };
    const box = (nodeKey: string, x: number, y: number, w: number, h: number, fill: string) => {
      if (w <= 0 || h <= 0) return;
      const rect = { x, y, width: w, height: h };
      retain(nodeKey, [x, y, w, h, fill], () =>
        new FixBoxNode<NodeProperties>(rect, { nodeKey, fill, strokeInside: true, skipHit: true }));
    };
    const label = (nodeKey: string, text: string, x: number, y: number, font: string, textColor: string) => {
      const rect = { x, y, width: width - x - 15, height: line };
      if (rect.width <= 0) return;
      retain(nodeKey, [x, y, text, font, textColor, width, line], () =>
        new LabelNode(rect, { nodeKey, text, font, textColor, baseline: rect.height / 2 + 5 }));
    };

    box('base:background', 0, 0, width, height, this.#theme.token('base.navigation.background'));
    box('base:divider', width - 1, 0, 1, height, this.#theme.token('base.navigation.divider'));
    if (empty) label('base:empty', this.#i18n.text('base.navigation.empty'), 16, 0, '13px sans-serif', this.#theme.token('base.navigation.empty'));
    const selectedText = this.#theme.token('base.navigation.selected');
    const activeText = this.#theme.token('base.navigation.active');
    const normalText = this.#theme.token('base.navigation.text');
    for (const row of rows) {
      const { tableId, viewId, top, selected, hovered, active, name } = row;
      const key = JSON.stringify([tableId, viewId]);
      const table = viewId === undefined;
      const ink = selected ? selectedText : active || table ? activeText : normalText;
      if (selected || hovered)
        box(key + ':background', padding, top + 1, width - 2 * padding, line - 2, selected ? this.#theme.token('selection.fill') : this.#theme.token('base.navigation.hover'));
      if (selected) box(key + ':selection', padding, top + 6, 3, 20, this.#theme.token('selection.stroke'));
      label(key + ':name', name, table ? 16 : 32, top, table ? '600 13px sans-serif' : '13px sans-serif', ink);
    }
    if (thumb) box('base:scrollbar', width - 5, thumb.top, 3, thumb.height, this.#theme.token('base.navigation.thumb'));
    this.#visible = next;
    return nodes;
  }
}
