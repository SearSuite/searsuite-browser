import { WebPlatform } from '@searsuite/sear-browser-adapters';
import { WebToolbarBindings } from '../src/web/WebToolbarBindings';
import { createWebToolbarBindings, createWebToolbarPresentation } from './createWebToolbarPresentation';

it('forwards only opted-in shortcuts from focused buttons of the active dialog', () => {
  const bindings = createWebToolbarBindings();
  const dialog = bindings.dialog('test.dialog', ['Delete']);
  const other = bindings.dialog('other');
  const handle = jest.fn(() => true);
  const unrelated = jest.fn(() => true);
  bindings.shortcut('test.dialog', 10, true)(handle);
  bindings.shortcut('other', 20, true)(unrelated);
  const root = document.createElement('div');
  const second = document.createElement('div');
  const button = document.createElement('button');
  const input = document.createElement('input');
  root.append(button, input);
  document.body.append(root, second);
  const press = (key = 'Delete', composing = false) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: composing });
    document.activeElement!.dispatchEvent(event);
    return event.defaultPrevented;
  };
  try {
    dialog.mount(root, jest.fn(), { nonModal: true });
    input.focus();
    expect(press()).toBe(false);
    button.focus();
    expect(press('Enter')).toBe(false);
    expect(press('Delete', true)).toBe(false);
    button.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
    expect(press()).toBe(true);
    other.mount(second, jest.fn());
    expect(press()).toBe(false);
    other.close();
    expect(handle).not.toHaveBeenCalled();
    expect(press()).toBe(true);
    expect(handle).toHaveBeenCalledTimes(1);
    expect(unrelated).not.toHaveBeenCalled();
    dialog.close();
    expect(press()).toBe(false);
  } finally {
    root.remove();
    second.remove();
  }
});

it('keeps a passive status message out of the active dialog and clipboard focus scopes', () => {
  const [commands, overlays, , shortcuts, clipboard, , , focus] = createWebToolbarPresentation();
  const bindings = new WebToolbarBindings(commands, overlays, shortcuts, focus);
  const dialog = bindings.dialog('test.dialog');
  const notice = bindings.notice('test.message', new WebPlatform(), 'test-toast');
  const root = document.createElement('div');
  const dismiss = jest.fn();
  const copy = jest.fn();
  clipboard.register({ key: 'test', priority: 0, handlers: {}, shortcuts: { onCopy: copy } });
  document.body.append(root);
  try {
    dialog.mount(root, dismiss);
    notice.show(document, 'Status');
    expect(overlays.active).toBe('test.dialog');
    expect(clipboard.invoke('copy')).toBe(false);
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.test-toast')?.textContent).toBe('Status');
    expect(overlays.active).toBeUndefined();
    expect(overlays.ownsFocus).toBe(false);
    expect(shortcuts.dispatch({ key: 'Escape' })).toBe(false);
    expect(clipboard.invoke('copy')).toBe(true);
    expect(copy).toHaveBeenCalledTimes(1);
  } finally {
    root.remove();
    bindings.dispose();
  }
  expect(document.querySelector('.test-toast')).toBeNull();
});
