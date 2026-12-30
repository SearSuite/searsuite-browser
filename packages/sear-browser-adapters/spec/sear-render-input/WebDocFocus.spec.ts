import { InsertDocTextCommand } from '@searsuite/sear-assembly-doc';
import { ExportDocStateCommand } from '@searsuite/sear-assembly-doc-kernel';
import { createDocEditor, DocZoomView, FocusDocCommand, ReadDocZoomQuery } from '@searsuite/sear-assembly-setup';
import { DocNodeRegistry, ParagraphNode, TextNode } from '@searsuite/sear-domain-doc';
import { createWebEditorAdapters, WebCanvasRenderContext, WebPlatform } from '../../src';

function mount(id: string) {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const editor = createDocEditor({
    documentState: {
      document: [DocNodeRegistry.create({
        type: ParagraphNode.nodeType, attrs: { id },
        content: [{ type: TextNode.nodeType, attrs: {}, content: [], text: id }],
      })],
    },
    viewExtensions: [DocZoomView],
    adapters: {
      ...createWebEditorAdapters(canvas),
      createRenderContext: () => new WebCanvasRenderContext(canvas, false, new WebPlatform()),
    },
  });
  const documentState = () => editor.commands.run(ExportDocStateCommand, undefined).documentState;
  const initial = documentState();
  editor.commands.run(InsertDocTextCommand, { text: '!' });
  return {
    initial, documentState, zoom: () => editor.queries.run(ReadDocZoomQuery, undefined),
    focus: () => editor.commands.run(FocusDocCommand, undefined),
    destroy: () => { editor.destroy(); canvas.remove(); },
  };
}

function shortcut(key: string) {
  const event = new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

it.each(['z', '='])('routes Ctrl+%s only to the focused Doc on the same document', (key) => {
  const first = mount('one');
  const second = mount('two');
  try {
    second.focus();
    expect(shortcut(key)).toBe(true);
    if (key === 'z') {
      expect(second.documentState()).toEqual(second.initial);
      expect(first.documentState()).not.toEqual(first.initial);
    } else {
      expect(second.zoom()).toBe(1.1);
      expect(first.zoom()).toBe(1);
    }
    first.focus();
    expect(shortcut(key)).toBe(true);
    if (key === 'z') expect(first.documentState()).toEqual(first.initial);
    else expect(first.zoom()).toBe(1.1);
  } finally {
    second.destroy();
    first.destroy();
  }
});
