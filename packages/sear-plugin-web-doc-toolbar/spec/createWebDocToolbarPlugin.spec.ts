import { createDocEditor } from '@searsuite/sear-assembly-setup';
import { createWebEditorAdapters, WebCanvasRenderContext, WebPlatform } from '@searsuite/sear-browser-adapters';
import { DocNodeRegistry, ParagraphNode } from '@searsuite/sear-domain-doc';
import { SearError } from '@searsuite/sear-foundation-error';
import { createWebDocToolbarPlugin } from '../src';

it('owns a distinct table picker per Doc and removes registrations on editor destruction', () => {
  const toolbar = createWebDocToolbarPlugin();
  function mount(id: string) {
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
