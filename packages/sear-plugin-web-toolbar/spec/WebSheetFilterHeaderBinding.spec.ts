import type { SheetPresentationContext } from '@searsuite/sear-assembly-core';
import { SheetFilterHeaderTargetKey } from '@searsuite/sear-render';
import { bindWebSheetFilterHeader } from '../src/web/WebSheetFilterHeaderBinding';
import { createWebToolbarPresentation } from './createWebToolbarPresentation';

it('opens only a winning primary-button Sheet filter hit, never a hover, secondary action or stale binding', () => {
  const pointer = createWebToolbarPresentation()[6];
  const open = jest.fn(() => true);
  const release = bindWebSheetFilterHeader(pointer, open);
  const position = { x: 13, y: 42, target: null, world: { x: 13, y: 42 }, core: {} as SheetPresentationContext };
  pointer.register({
    key: SheetFilterHeaderTargetKey, priority: 10, hit: ({ x }) => x === 13 ? { row: 0, column: 4 } : undefined,
  });
  pointer.update(position);
  expect(open).not.toHaveBeenCalled();
  expect(pointer.dispatchInput({ kind: 'down', position, button: 2 })).toBe(false);
  expect(pointer.dispatchInput({ kind: 'down', position: { ...position, x: 0 }, button: 0 })).toBe(false);
  const unblock = pointer.register({ key: 'higher', priority: 20, hit: () => true });
  expect(pointer.dispatchInput({ kind: 'down', position, button: 0 })).toBe(false);
  expect(open).not.toHaveBeenCalled();
  unblock();
  expect(pointer.dispatchInput({ kind: 'down', position, button: 0 })).toBe(true);
  expect(open).toHaveBeenCalledWith(4);
  release();
  expect(pointer.dispatchInput({ kind: 'down', position, button: 0 })).toBe(false);
  expect(open).toHaveBeenCalledTimes(1);
});
