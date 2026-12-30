import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { PluginKey, PresentationPlugin } from '@searsuite/sear-assembly-plugin';
import { I18nPlugin, ThemePlugin } from '@searsuite/sear-render';
import { FixBoxNode, IconNode, LabelNode, RenderNode, SceneGraph, type NodeProperties } from '@searsuite/sear-render-node';
import {
  BaseBookNavigationView,
  ClickBaseNavigationCommand,
  HoverBaseNavigationCommand,
  ResizeBaseViewportCommand,
  ScrollBaseNavigationCommand,
  createBaseBookEditor,
} from '@searsuite/sear-assembly-setup';
import { createBaseBook } from '@searsuite/sear-assembly-base-kernel';
import { ReadBaseNavigationQuery, ChangeBaseTableCommand } from '@searsuite/sear-assembly-base';
import { createBaseSnapshot } from '@searsuite/sear-domain-base';
import { WebBaseBookNavigationView, WebPlatform, WebSvgRenderContext, createWebEditorAdapters } from '../src';

test('the Web host binds a navigation renderer to an isolated BaseBook mount', () => {
  const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const { platform } = createWebEditorAdapters(root);
  expect(platform).toBe(WebPlatform);
  const book = createBaseBook({ documentState: createBaseSnapshot(), adapters: { platform } });
  const context = new WebSvgRenderContext(root, new WebPlatform());
  const text = jest.spyOn(context, 'fillText');
  const stroke = jest.spyOn(context, 'stroke');
  const render = jest.spyOn(WebBaseBookNavigationView.prototype, 'render');
  const update = jest.spyOn(SceneGraph.prototype, 'updateViewportNodes');
  const scene = (): readonly RenderNode<NodeProperties>[] => update.mock.calls.at(-1)![1];
  const editor = createBaseBookEditor({
    commands: book.commands,
    queries: book.queries,
    observations: book.observations,
    adapters: { platform, createRenderContext: () => context },
    views: { navigation: WebBaseBookNavigationView },
    viewport: { width: 400, height: 320, rasterScale: 1 },
    renderOnly: true,
  });
  try {
    expect(render.mock.instances[0]).toBeInstanceOf(BaseBookNavigationView);
    expect(scene().filter((node) => node instanceof LabelNode).map((node) => node.text)).toEqual(['No tables']);
    expect(text).toHaveBeenCalledWith('No tables', 16, 21);
    book.commands.run(ChangeBaseTableCommand, {
      tableId: 'a',
      change: {
        action: 'insert',
        value: {
          name: 'Tasks',
          primaryFieldId: 'name',
          fieldOrder: ['name'],
          fields: { name: { name: 'Name', type: 'text' } },
          records: {},
          recordOrder: [],
          viewOrder: ['all', 'board', 'date'],
          views: {
            all: { type: 'grid', name: 'All', visibleFieldIds: ['name'], sort: [] },
            board: { type: 'kanban', name: 'Board', visibleFieldIds: ['name'], sort: [] },
            date: { type: 'calendar', name: 'Calendar', visibleFieldIds: ['name'], sort: [] },
          },
        },
      },
    });
    expect(text).toHaveBeenCalledWith('Tasks', 16, 21);
    expect(text).toHaveBeenCalledWith('Calendar', 32, 117);
    expect(stroke).not.toHaveBeenCalled();
    const initial = scene();
    expect(initial.every((node) => node instanceof RenderNode && node.properties.skipHit)).toBe(true);
    expect(initial.some((node) => node instanceof FixBoxNode)).toBe(true);
    expect(initial.filter((node) => node instanceof LabelNode).map((node) => node.text))
      .toEqual(['Tasks', 'All', 'Board', 'Calendar']);
    expect(initial.some((node) => node instanceof IconNode)).toBe(false);
    const table = initial.find((node) => node instanceof LabelNode && node.text === 'Tasks')!;
    expect(table.y).toBe(0);
    expect(new Set(initial.map((node) => node.nodeKey)).size).toBe(initial.length);
    editor.commands.run(HoverBaseNavigationCommand, { x: 80, y: 80 });
    expect(scene()).toHaveLength(initial.length + 1);
    for (const node of initial) expect(scene().find((item) => item.nodeKey === node.nodeKey)).toBe(node);
    const calls = update.mock.calls.length;
    editor.commands.run(HoverBaseNavigationCommand, { x: 81, y: 80 });
    expect(update).toHaveBeenCalledTimes(calls);
    editor.commands.run(ClickBaseNavigationCommand, { x: 80, y: 80 });
    expect(book.queries.run(ReadBaseNavigationQuery, undefined).viewId).toBe('board');
    expect(render.mock.calls.at(-1)?.[0].rows[2]).toMatchObject({ type: 'kanban', selected: true });
    const selected = scene().find((node) => node instanceof LabelNode && node.text === 'Board')!;
    expect(selected.properties.textColor).toBe('#2359ba');
    const dispose = jest.spyOn(selected, 'dispose');
    editor.commands.run(ClickBaseNavigationCommand, { x: 20, y: 16 });
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(scene().some((node) => node instanceof IconNode)).toBe(false);
    expect(scene().filter((node) => node instanceof LabelNode).map((node) => node.text)).toEqual(['Tasks']);
    expect(render.mock.calls.at(-1)?.[0].rows).toHaveLength(1);
    expect(new Set(render.mock.instances).size).toBe(1);
    editor.commands.run(ClickBaseNavigationCommand, { x: 20, y: 16 });
    editor.commands.run(ResizeBaseViewportCommand, { width: 130, height: 64, rasterScale: 1 });
    editor.commands.run(ScrollBaseNavigationCommand, 64);
    const visible = scene().filter((node) => node instanceof LabelNode);
    expect(visible.map((node) => node.text)).toEqual(['Board', 'Calendar']);
    expect(visible[0]).not.toBe(selected);
    expect(visible[0].y).toBe(0);
    expect(scene().some((node) => node.nodeKey === 'base:scrollbar')).toBe(true);
    expect(stroke).not.toHaveBeenCalled();
  } finally {
    editor.destroy();
    book.destroy();
    update.mockRestore();
    render.mockRestore();
  }
});


test('Web navigation reads the palette and display locale contributed to this BaseBook', () => {
  @Injectable()
  class BrandPlugin extends PresentationPlugin {
    public static readonly symbol = Symbol('BrandPlugin');
    public constructor(
      @Inject(ThemePlugin.symbol) private readonly theme: ThemePlugin,
      @Inject(I18nPlugin.symbol) private readonly i18n: I18nPlugin,
    ) {
      super(new PluginKey('BrandPlugin'));
    }

    protected onInitialize(): () => void {
      const key = this.key.key;
      const releaseTheme = this.theme.register({ key, priority: 5, tokens: { 'base.navigation.background': '#112233' } });
      const releaseLocale = this.i18n.register({ key, priority: 5, locale: 'zh-CN' });
      return () => { releaseTheme(); releaseLocale(); };
    }
  }

  const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const context = new WebSvgRenderContext(root, new WebPlatform());
  const text = jest.spyOn(context, 'fillText');
  const paint = jest.spyOn(context, 'setFillStyle');
  const book = createBaseBook({ documentState: createBaseSnapshot(), adapters: { platform: WebPlatform } });
  const editor = createBaseBookEditor({
    commands: book.commands,
    queries: book.queries,
    observations: book.observations,
    adapters: { platform: WebPlatform, createRenderContext: () => context },
    views: { navigation: WebBaseBookNavigationView },
    viewport: { width: 400, height: 320, rasterScale: 1 },
    presentationPlugins: [BrandPlugin],
  });
  try {
    expect(text).toHaveBeenCalledWith('暂无数据表', 16, 21);
    expect(paint).toHaveBeenCalledWith('#112233');
  } finally {
    editor.destroy();
    book.destroy();
    text.mockRestore();
    paint.mockRestore();
  }
});
