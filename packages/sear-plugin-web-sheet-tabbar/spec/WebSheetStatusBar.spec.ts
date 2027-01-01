/** @jest-environment jsdom */
import { WebSheetStatusBar } from '../src/web/WebSheetStatusBar';

it('BUG-1444 both zoom buttons preserve pointer focus and still support activation', () => {
  const bar = new WebSheetStatusBar();
  const host = document.createElement('div');
  const plus = jest.fn();
  const minus = jest.fn();
  bar.mount(host, { statusText: '', zoomText: '100%', zoomEnabled: true, onZoomInClick: plus, onZoomOutClick: minus });
  for (const button of Array.from(host.querySelectorAll<HTMLButtonElement>('.sear-sheet-bottom-bar__zoom-button'))) {
    expect(button.dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))).toBe(false);
    button.click();
  }
  expect(plus).toHaveBeenCalledTimes(1);
  expect(minus).toHaveBeenCalledTimes(1);
  bar.destroy();
});
