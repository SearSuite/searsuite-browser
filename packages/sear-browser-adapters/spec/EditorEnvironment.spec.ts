import { Container } from '@searsuite/sear-foundation-di';
import { Scroller } from '@searsuite/sear-render-scroll';
import {
  createWebEditorAdapters, createWebRenderContext, WebKeyboardRouter, WebPlatform, WebPointerCapture,
} from '../src';

describe('explicit Web editor bindings', () => {
  it.each(['canvas', 'svg', 'webgl'] as const)('rejects a missing %s platform before accessing the device', (renderer) => {
    const canvas = document.createElement('canvas');
    const getContext = jest.spyOn(canvas, 'getContext');
    expect(() => Reflect.apply(createWebRenderContext, null, [canvas, renderer])).toThrow('platform adapter');
    expect(getContext).not.toHaveBeenCalled();
  });

  it('captures a platform supplied by a host getter only once', () => {
    class Options {
      readonly #platform = new WebPlatform();
      reads = 0;
      get platform() {
        if (++this.reads > 1) throw new Error('repeated lookup');
        return this.#platform;
      }
    }
    const options = new Options();
    const environment = createWebEditorAdapters(document.createElement('canvas'), options);
    expect(environment.platformInstance).toBeInstanceOf(WebPlatform);
    expect(options.reads).toBe(1);
  });

  it('keeps prebound inputs without requesting their Web defaults', () => {
    const container = new Container();
    const surface = document.createElement('div');
    const keyboard = new EventTarget();
    const pointer = new EventTarget();
    container.registerBorrowedInstance(Scroller.ContainerSymbol, surface);
    container.registerBorrowedInstance(WebKeyboardRouter.eventTargetSymbol, keyboard);
    container.registerBorrowedInstance(WebPointerCapture.eventTargetSymbol, pointer);
    const environment = createWebEditorAdapters(document.createElement('canvas'), {
      get keyboardEventTarget(): EventTarget { throw new Error('default keyboard is disabled'); },
    });
    environment.registerEnvironment(container);
    expect(container.resolve(Scroller.ContainerSymbol)).toBe(surface);
    expect(container.resolve(WebKeyboardRouter.eventTargetSymbol)).toBe(keyboard);
    expect(container.resolve(WebPointerCapture.eventTargetSymbol)).toBe(pointer);
    container.reset();
  });
});
