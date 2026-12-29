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
    expect(text).toHaveBeenCalledWith('Tables', 16, 27);
    expect(text).toHaveBeenCalledWith('No tables', 16, 64);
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
    expect(text).toHaveBeenCalledWith('Tasks', 16, 65);
    expect(text).toHaveBeenCalledWith('Calendar', 32, 161);
    expect(stroke).not.toHaveBeenCalled();
    const initial = scene();
    expect(initial.every((node) => node instanceof RenderNode && node.properties.skipHit)).toBe(true);
    expect(initial.some((node) => node instanceof FixBoxNode)).toBe(true);
    expect(initial.filter((node) => node instanceof LabelNode).map((node) => node.text))
      .toEqual(['Tables', 'Tasks', 'All', 'Board', 'Calendar']);
    expect(initial.some((node) => node instanceof IconNode)).toBe(false);
    const table = initial.find((node) => node instanceof LabelNode && node.text === 'Tasks')!;
    expect(table.properties.overlayClipRect).toEqual({ x: 0, y: 44, width: 240, height: 276 });
    expect(new Set(initial.map((node) => node.nodeKey)).size).toBe(initial.length);
    editor.commands.run(HoverBaseNavigationCommand, { x: 80, y: 124 });
    expect(scene()).toHaveLength(initial.length + 1);
    for (const node of initial) expect(scene().find((item) => item.nodeKey === node.nodeKey)).toBe(node);
    const calls = update.mock.calls.length;
    editor.commands.run(HoverBaseNavigationCommand, { x: 81, y: 124 });
    expect(update).toHaveBeenCalledTimes(calls);
    editor.commands.run(ClickBaseNavigationCommand, { x: 80, y: 124 });
    expect(book.queries.run(ReadBaseNavigationQuery, undefined).viewId).toBe('board');
    expect(render.mock.calls.at(-1)?.[0].rows[2]).toMatchObject({ type: 'kanban', selected: true });
    const selected = scene().find((node) => node instanceof LabelNode && node.text === 'Board')!;
    expect(selected.properties.textColor).toBe('#2359ba');
    const dispose = jest.spyOn(selected, 'dispose');
    editor.commands.run(ClickBaseNavigationCommand, { x: 20, y: 60 });
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(scene().some((node) => node instanceof IconNode)).toBe(false);
    expect(scene().filter((node) => node instanceof LabelNode).map((node) => node.text)).toEqual(['Tables', 'Tasks']);
    expect(render.mock.calls.at(-1)?.[0].rows).toHaveLength(1);
    expect(new Set(render.mock.instances).size).toBe(1);
    editor.commands.run(ClickBaseNavigationCommand, { x: 20, y: 60 });
    editor.commands.run(ResizeBaseViewportCommand, { width: 130, height: 108, rasterScale: 1 });
    editor.commands.run(ScrollBaseNavigationCommand, 64);
    const visible = scene().filter((node) => node instanceof LabelNode);
    expect(visible.map((node) => node.text)).toEqual(['Tables', 'Board', 'Calendar']);
    expect(visible[1]).not.toBe(selected);
    expect(visible[1].y).toBe(44);
    expect(scene().some((node) => node.nodeKey === 'base:scrollbar')).toBe(true);
    expect(stroke).not.toHaveBeenCalled();
  } finally {
    editor.destroy();
    book.destroy();
    update.mockRestore();
    render.mockRestore();
  }
});
