import { WebPlatform } from '@searsuite/sear-browser-adapters';
import { type RenderContext } from '@searsuite/sear-render-context';

import { WebPointerCapture } from '../../src';

function createCapture(eventTarget: EventTarget, root: HTMLElement): WebPointerCapture {
  return new WebPointerCapture({ getRoot: () => root } as unknown as RenderContext, new WebPlatform(), eventTarget);
}

describe('WebPointerCapture', () => {
  it.each([['BUG-1481', 'Shift', 'shiftKey'],['BUG-1500', 'Alt', 'altKey']])('%s reprojects the last point on %s press and release', (_, key, flag) => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const onMove = jest.fn();
    capture.start({ onMove, onRelease: jest.fn() });
    target.dispatchEvent(new MouseEvent('mousemove', { clientX: 123, clientY: 45 }));
    target.dispatchEvent(new KeyboardEvent('keydown', { key, [flag]: true }));
    expect(onMove).toHaveBeenLastCalledWith(expect.objectContaining({ view:{ x:123, y:45 }, [flag]:true }));
    target.dispatchEvent(new KeyboardEvent('keyup', { key }));
    expect(onMove.mock.lastCall[0][flag]).toBeFalsy();
    capture.stop();
    target.dispatchEvent(new KeyboardEvent('keydown', { key, [flag]: true }));
    expect(onMove).toHaveBeenCalledTimes(3);
  });
  it('BUG-1499 ignores a secondary mouseup while primary capture is held', () => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const onRelease = jest.fn();
    capture.start({ onRelease });
    target.dispatchEvent(new MouseEvent('mouseup', { button:2, buttons:1 }));
    expect(onRelease).not.toHaveBeenCalled();
    target.dispatchEvent(new MouseEvent('mouseup', { button:0, buttons:0 }));
    expect(onRelease).toHaveBeenCalledTimes(1);
  });
  it('normalizes captured movement and release to render-root view coordinates', () => {
    const target = document.createElement('div');
    const root = document.createElement('canvas');
    jest.spyOn(root, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20 } as DOMRect);
    const capture = createCapture(target, root);
    const onMove = jest.fn();
    const onRelease = jest.fn();

    capture.start({ onMove, onRelease });
    target.dispatchEvent(new MouseEvent('mousemove', { clientX: 42, clientY: 65 }));
    target.dispatchEvent(new MouseEvent('mouseup', { clientX: 50, clientY: 80, shiftKey: true }));
    target.dispatchEvent(new MouseEvent('mousemove', { clientX: 90, clientY: 90 }));
    target.dispatchEvent(new MouseEvent('mouseup'));

    expect(onMove).toHaveBeenCalledWith({ view: { x: 32, y: 45 } });
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onRelease).toHaveBeenCalledWith({ view: { x: 40, y: 60 }, shiftKey: true });
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('reads Option independently from movement and release', () => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const onMove = jest.fn(), onRelease = jest.fn();
    capture.start({ onMove, onRelease });
    target.dispatchEvent(new MouseEvent('mousemove', { altKey: true }));
    target.dispatchEvent(new MouseEvent('mouseup', { altKey: false }));
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ altKey: true }));
    expect(onRelease.mock.calls[0][0].altKey).toBeUndefined();
    capture.start({ onRelease });
    target.dispatchEvent(new MouseEvent('mouseup', { altKey: true }));
    expect(onRelease).toHaveBeenLastCalledWith(expect.objectContaining({ altKey: true }));
  });

  it('cancels a capture without releasing the gesture', () => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const onCancel = jest.fn();
    const onRelease = jest.fn();
    capture.start({ onCancel, onRelease });
    target.dispatchEvent(new Event('pointercancel'));
    target.dispatchEvent(new MouseEvent('mouseup'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onRelease).not.toHaveBeenCalled();
  });

  it('supports explicit session disposal and defensive stop', () => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const onRelease = jest.fn();

    const dispose = capture.start({ onRelease });
    dispose();
    target.dispatchEvent(new MouseEvent('mouseup'));
    expect(onRelease).not.toHaveBeenCalled();

    capture.start({ onRelease });
    capture.stop();
    capture.stop();
    target.dispatchEvent(new MouseEvent('mouseup'));
    expect(onRelease).not.toHaveBeenCalled();
  });

  it('does not let a stale disposer stop a newer session', () => {
    const target = document.createElement('div');
    const capture = createCapture(target, document.createElement('canvas'));
    const firstRelease = jest.fn();
    const secondRelease = jest.fn();

    const disposeFirst = capture.start({ onRelease: firstRelease });
    capture.start({ onRelease: secondRelease });
    disposeFirst();
    target.dispatchEvent(new MouseEvent('mouseup', { clientX: 4, clientY: 5 }));

    expect(firstRelease).not.toHaveBeenCalled();
    expect(secondRelease).toHaveBeenCalledTimes(1);
  });

  it('keeps separate editor instances isolated', () => {
    const firstTarget = document.createElement('div');
    const secondTarget = document.createElement('div');
    const firstRelease = jest.fn();
    const secondRelease = jest.fn();
    createCapture(firstTarget, document.createElement('canvas')).start({ onRelease: firstRelease });
    createCapture(secondTarget, document.createElement('canvas')).start({ onRelease: secondRelease });

    firstTarget.dispatchEvent(new MouseEvent('mouseup'));

    expect(firstRelease).toHaveBeenCalledTimes(1);
    expect(secondRelease).not.toHaveBeenCalled();
  });
});

describe('physical pointer ownership', () => {
  const sample = (kind: string, pointerId: number) =>
    Object.assign(new MouseEvent(kind, { clientX: 32, clientY: 50, cancelable: true }), { pointerId });

  test('filters unrelated pointers and releases native capture exactly once on loss', () => {
    const target = document.createElement('div');
    const root = document.createElement('canvas');
    root.setPointerCapture = jest.fn();
    root.hasPointerCapture = jest.fn(() => true);
    root.releasePointerCapture = jest.fn();
    const capture = createCapture(target, root);
    const onMove = jest.fn(), onRelease = jest.fn(), onCancel = jest.fn();
    const stop = capture.listenStart((point, pointerId) => {
      expect(point.view).toEqual({ x: 32, y: 50 });
      capture.start({ pointerId, onMove, onRelease, onCancel });
      return true;
    });
    const start = sample('pointerdown', 7);
    root.dispatchEvent(start);
    expect(start.defaultPrevented).toBe(true);
    expect(root.setPointerCapture).toHaveBeenCalledWith(7);
    target.dispatchEvent(sample('pointermove', 8));
    target.dispatchEvent(sample('pointerup', 8));
    target.dispatchEvent(sample('pointercancel', 8));
    target.dispatchEvent(sample('pointermove', 7));
    root.dispatchEvent(sample('lostpointercapture', 7));
    target.dispatchEvent(sample('pointerup', 7));
    stop();
    capture.stop();
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onRelease).not.toHaveBeenCalled();
    expect(root.releasePointerCapture).toHaveBeenCalledTimes(1);
  });

  test('failed native capture does not retain a session and a new pointer can commit', () => {
    const target = document.createElement('div');
    const root = document.createElement('canvas');
    const capture = createCapture(target, root);
    const onRelease = jest.fn();
    root.setPointerCapture = jest.fn().mockImplementationOnce(() => { throw new Error('gone'); });
    root.hasPointerCapture = jest.fn(() => false);
    expect(() => capture.start({ pointerId: 1, onRelease })).toThrow('gone');
    capture.start({ pointerId: 2, onRelease });
    target.dispatchEvent(sample('pointerup', 1));
    target.dispatchEvent(sample('pointerup', 2));
    expect(onRelease).toHaveBeenCalledTimes(1);
  });
});

it('BUG-1500 remembers a move consumed by an embedded editor without dispatching it twice', () => {
  const target = document.createElement('div');
  const root = document.createElement('canvas');
  target.append(root);
  root.addEventListener('mousemove', e => e.stopPropagation());
  const capture = createCapture(target, root), onMove = jest.fn();
  capture.start({ onMove, onRelease: jest.fn() });
  root.dispatchEvent(new MouseEvent('mousemove', { clientX:47, clientY:50, bubbles:true }));
  expect(onMove).not.toHaveBeenCalled();
  root.dispatchEvent(new KeyboardEvent('keydown', { key:'Alt', altKey:true, bubbles:true }));
  expect(onMove).toHaveBeenCalledWith({ view:{x:47,y:50}, altKey:true });
  capture.stop();
});
