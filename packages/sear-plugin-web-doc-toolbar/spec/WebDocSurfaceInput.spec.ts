import { createDocEditor, DocBlockSortView, ReadDocBlockBoundsQuery, ReadDocBlockGestureQuery } from '@searsuite/sear-assembly-setup';
import { createWebEditorAdapters, WebCanvasRenderContext, WebPlatform } from '@searsuite/sear-browser-adapters';
import { DocNodeRegistry, ParagraphNode, TextNode } from '@searsuite/sear-domain-doc';
import { PointerPlugin } from '@searsuite/sear-render-cursor';
import { WebDocBlockHandlePlugin, WebDocTableMenu } from '../src';

it('routes Doc grip hover through local pointer input and shares a pending frame with the table menu', () => {
  jest.useFakeTimers();
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const adapters = createWebEditorAdapters(canvas);
  const surface = { left: 35, top: 160, width: 600, height: 400 };
  jest.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(surface as DOMRect);
  let resolvePointer!: () => PointerPlugin;
  const editor = createDocEditor({
    viewport: { width: surface.width, height: surface.height },
    documentState: { document: [DocNodeRegistry.create({
      type: ParagraphNode.nodeType,
      attrs: { id: 'block' },
      content: [{ type: TextNode.nodeType, attrs: {}, content: [], text: 'Alpha' }],
    })] },
    viewExtensions: [DocBlockSortView, WebDocBlockHandlePlugin, WebDocTableMenu],
    adapters: {
      ...adapters,
      createRenderContext: () => new WebCanvasRenderContext(canvas, false, new WebPlatform()),
      registerEnvironment: (container) => {
        adapters.registerEnvironment(container);
        // Registration occurs during assembly. Resolve the completed service at first use.
        resolvePointer = () => container.resolve<PointerPlugin>(PointerPlugin.symbol);
      },
    },
  });
  try {
    const pointer = resolvePointer();
    const root = document.querySelector<HTMLElement>('.sear-doc-block-menu')!;
    expect(document.querySelector('.sear-doc-table-menu')).not.toBeNull();
    const { rect } = editor.queries.run(ReadDocBlockBoundsQuery, undefined)[0];
    const position = { x: rect.x + 1, y: rect.y + 1 };
    canvas.dispatchEvent(new MouseEvent('mousemove', {
      clientX: surface.left + position.x, clientY: surface.top + position.y, buttons: 1,
    }));
    jest.advanceTimersByTime(32);
    expect(root.hidden).toBe(true);

    const frame = jest.spyOn(window, 'requestAnimationFrame');
    pointer.dispatchInput({ kind: 'move', position, buttons: 0 });
    window.dispatchEvent(new Event('resize'));
    expect(frame).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(32);
    expect(root.hidden).toBe(false);
    expect(parseFloat(root.style.top)).toBeGreaterThanOrEqual(surface.top);
    const grip = root.querySelector('button')!;
    const external = document.createElement('input');
    const media = window.matchMedia;
    try {
      document.body.append(external);
      window.matchMedia = () => ({ matches: true } as MediaQueryList);
      grip.setPointerCapture = jest.fn();
      grip.hasPointerCapture = () => true;
      grip.releasePointerCapture = jest.fn();
      external.focus();
      grip.dispatchEvent(Object.assign(new MouseEvent('pointerdown', {
        cancelable: true, clientX: surface.left + position.x, clientY: surface.top + position.y,
      }), { pointerId: 7 }));
      expect(grip.setPointerCapture).toHaveBeenCalledWith(7);
      expect(document.activeElement?.id).toBe('searTextInput');
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      expect(editor.queries.run(ReadDocBlockGestureQuery, undefined)).toBeNull();
      expect(grip.releasePointerCapture).toHaveBeenCalledWith(7);
    } finally {
      external.remove();
      window.matchMedia = media;
    }
    window.dispatchEvent(new Event('resize'));
  } finally {
    editor.destroy();
    jest.advanceTimersByTime(32);
    jest.restoreAllMocks();
    jest.useRealTimers();
    canvas.remove();
  }
  expect(document.querySelector('.sear-doc-block-menu, .sear-doc-table-menu')).toBeNull();
});
