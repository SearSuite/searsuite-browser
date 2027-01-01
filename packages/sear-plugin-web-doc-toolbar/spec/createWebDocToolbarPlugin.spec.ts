import { createDocEditor } from '@searsuite/sear-assembly-setup';
import { createWebEditorAdapters, WebCanvasRenderContext, WebPlatform } from '@searsuite/sear-browser-adapters';
import { DocNodeRegistry, ParagraphNode } from '@searsuite/sear-domain-doc';
import { SearError } from '@searsuite/sear-foundation-error';
import { createWebDocToolbarPlugin, WebDocTableMenu } from '../src';
import { ToolbarControlFactory, ToolbarSurfaceFactory, createWebToolbarSurfaces } from '@searsuite/sear-plugin-web-toolbar';

function createHost(toolbar: ReturnType<typeof createWebDocToolbarPlugin>, id: string) {
  const canvas = document.createElement('canvas');
  const root = document.createElement('div');
  document.body.append(canvas, root);
  const editor = createDocEditor({
    documentState: { document: [DocNodeRegistry.create({
      type: ParagraphNode.nodeType, attrs: { id }, content: [],
    })] },
    presentationPlugins: [toolbar.plugin],
    adapters: {
      ...createWebEditorAdapters(canvas),
      createRenderContext: () => new WebCanvasRenderContext(canvas, false, new WebPlatform()),
    },
  });
  return { editor, root, canvas };
}

it('owns a distinct table picker per Doc and removes registrations on editor destruction', () => {
  const toolbar = createWebDocToolbarPlugin();
  function mount(id: string) {
    const { editor, root } = createHost(toolbar, id);
    toolbar.createToolbar(editor, { tableBlockActions: true }).mount(root);
    const trigger = root.querySelector<HTMLButtonElement>('[data-testid="doc-insert-table"]')!;
    return { editor, trigger, root };
  }
  const first = mount('first');
  const second = mount('second');
  try {
    expect(() => createWebDocToolbarPlugin().createToolbar(first.editor)).toThrow(SearError);
    first.trigger.click();
    second.trigger.click();
    expect(document.querySelectorAll('.sear-doc-table-picker:not([hidden])')).toHaveLength(2);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(first.trigger.getAttribute('aria-expanded')).toBe('true');
    expect(second.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(second.trigger);
    toolbar.createToolbar(first.editor).mount(first.root);
    expect(first.trigger.isConnected).toBe(false);
    expect(document.querySelectorAll('.sear-doc-table-picker')).toHaveLength(1);
  } finally {
    first.editor.destroy();
    second.editor.destroy();
    document.body.replaceChildren();
  }
  expect(() => toolbar.createToolbar(first.editor)).toThrow(expect.objectContaining({
    code: 'SEAR_ERROR',
    details: { plugin: 'WebDocToolbarPlugin', operation: 'createToolbar' },
  }));
});

it('allows a custom panel and size picker without constructing the default picker on remount', () => {
  const panel = { active: false, open: jest.fn(), close: jest.fn(), handleEscape: jest.fn() };
  const destroy = jest.fn();
  const createPanel = jest.fn(() => panel);
  const createPicker = jest.fn(() => ({ close: jest.fn(), destroy }));
  const toolbar = createWebDocToolbarPlugin({ createPanel, createPicker });
  const { editor, root, canvas } = createHost(toolbar, 'host');
  try {
    expect(createPanel).toHaveBeenCalledWith(expect.anything(), 'doc.toolbar.tablePicker');
    toolbar.createToolbar(editor, { tableBlockActions: true }).mount(root);
    const trigger = root.querySelector('[data-testid="doc-insert-table"]');
    expect(createPicker).toHaveBeenCalledWith(trigger, panel, expect.any(Function));
    expect(document.querySelector('.sear-doc-table-picker')).toBeNull();
    toolbar.createToolbar(editor, { tableBlockActions: true }).mount(root);
    expect(createPanel).toHaveBeenCalledTimes(1);
    expect(createPicker).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledTimes(1);
  } finally {
    editor.destroy();
    root.remove();
    canvas.remove();
  }
  expect(destroy).toHaveBeenCalledTimes(2);
});

it('releases the previous toolbar once and recovers from a failed replacement factory', () => {
  const first = { mount: jest.fn(), unmount: jest.fn(), destroy: jest.fn() };
  const second = { mount: jest.fn(), unmount: jest.fn(), destroy: jest.fn() };
  let attempt = 0;
  const toolbar = createWebDocToolbarPlugin(() => {
    if (++attempt === 2) throw new Error('Unavailable');
    return attempt === 1 ? first : second;
  });
  const { editor, root, canvas } = createHost(toolbar, 'recovery');
  try {
    expect(toolbar.createToolbar(editor)).toBe(first);
    expect(() => toolbar.createToolbar(editor)).toThrow('Unavailable');
    expect(first.destroy).toHaveBeenCalledTimes(1);
    expect(toolbar.createToolbar(editor)).toBe(second);
  } finally {
    editor.destroy();
    root.remove();
    canvas.remove();
  }
  expect(first.destroy).toHaveBeenCalledTimes(1);
  expect(second.destroy).toHaveBeenCalledTimes(1);
});

it('preserves a stateful panel and picker provider across two editors sharing the plugin', () => {
  class Host {
    readonly #panels = new Set<object>();
    public opened = 0;
    public destroyed = 0;
    public createPanel() {
      const panel = { active: false, open: jest.fn(), close: jest.fn(), handleEscape: jest.fn() };
      this.#panels.add(panel);
      return panel;
    }
    public createPicker(_trigger: HTMLButtonElement, panel: object) {
      expect(this.#panels.has(panel)).toBe(true);
      ++this.opened;
      return { close: jest.fn(), destroy: () => { ++this.destroyed; } };
    }
  }
  const host = new Host();
  const plugin = createWebDocToolbarPlugin(host);
  const first = createHost(plugin, 'one');
  const second = createHost(plugin, 'two');
  try {
    for (const { editor, root } of [first, second, first])
      plugin.createToolbar(editor, { tableBlockActions: true }).mount(root);
    expect(host.opened).toBe(3);
    expect(host.destroyed).toBe(1);
  } finally {
    for (const { editor, root, canvas } of [first, second]) {
      editor.destroy();
      root.remove();
      canvas.remove();
    }
  }
  expect(host.destroyed).toBe(3);
});


it.each(['surface', 'control'] as const)('resolves table picker and table menu from the editor %s factory', (source) => {
  const factory = createWebToolbarSurfaces();
  const bindings = jest.spyOn(factory, 'createBindings');
  const borders = jest.spyOn(factory, 'createBorderPanel');
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const adapters = createWebEditorAdapters(canvas);
  const editor = createDocEditor({
    documentState: { document: [] },
    presentationPlugins: [createWebDocToolbarPlugin().plugin],
    viewExtensions: [WebDocTableMenu],
    adapters: {
      ...adapters,
      registerEnvironment(container) {
        adapters.registerEnvironment(container);
        container.registerInstance(ToolbarControlFactory.symbol, {
          defaultSurfaces: source === 'control' ? factory : createWebToolbarSurfaces(),
        });
        if (source === 'surface') container.registerInstance(ToolbarSurfaceFactory.symbol, factory);
      },
      createRenderContext: () => new WebCanvasRenderContext(canvas, false, new WebPlatform()),
    },
  });
  try {
    expect(bindings).toHaveBeenCalledTimes(1);
    expect(borders).toHaveBeenCalledTimes(1);
  } finally {
    editor.destroy();
    canvas.remove();
  }
});
