import * as defaultBindings from '../src/web/WebToolbarBindingFactory';
import { WebToolbarSurfaceFactory } from '../src/web/WebToolbarSurfaceFactory';
import { StatusNoticeAdapter } from '../src/StatusNoticeAdapter';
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

it('routes feedback through the injected surface and ignores late expiry after replacement or disposal', () => {
  const [commands, overlays, , shortcuts, , , , focus] = createWebToolbarPresentation();
  const timers: Array<() => void> = [];
  const closed = jest.fn(), expired = jest.fn();
  class Notice extends StatusNoticeAdapter<Document> {
    public show(_context: Document, _text: string, expire: () => void) { timers.push(expire); }
    public close() { closed(); }
  }
  class Surfaces extends WebToolbarSurfaceFactory {
    public override createNotice() { return new Notice(); }
  }
  const bindings = new Surfaces().createBindings(commands, overlays, shortcuts, focus);
  const message = bindings.notice('test.custom', new WebPlatform(), 'custom');
  message.show(document, 'first', expired);
  message.show(document, 'second', expired);
  timers[0]();
  expect(closed).not.toHaveBeenCalled();
  timers[1]();
  expect(expired).toHaveBeenCalledTimes(1);
  expect(closed).toHaveBeenCalledTimes(1);
  message.show(document, 'third', expired);
  bindings.dispose();
  bindings.dispose();
  timers[2]();
  message.show(document, 'ignored');
  expect(timers).toHaveLength(3);
  expect(expired).toHaveBeenCalledTimes(1);
  expect(closed).toHaveBeenCalledTimes(2);
});

it('uses a replacement panel, dialog and passive controls in the same editor lifetime', () => {
  const [commands, overlays, , shortcuts, , , , focus] = createWebToolbarPresentation();
  const panel = { active: false, open: jest.fn(), close: jest.fn(), handleEscape: jest.fn() };
  const dialog = { mount: jest.fn(), close: jest.fn() };
  const hint = { show: jest.fn(), close: jest.fn() };
  const view = { show: jest.fn(), close: jest.fn() };
  const release = jest.fn();
  const factory = {
    createPanel: jest.fn(() => panel),
    createDialog: jest.fn(() => dialog),
    createHint: jest.fn(() => hint),
    createNotice: jest.fn(() => view),
    bindNotice: jest.fn((_hint, _view, own) => {
      own(release);
      return view;
    }),
  };
  const bindings = new WebToolbarSurfaceFactory(factory).createBindings(commands, overlays, shortcuts, focus);
  expect(bindings.dialog('settings', ['F2'])).toBe(dialog);
  expect(factory.createPanel).toHaveBeenCalledWith('settings', commands, overlays, shortcuts, expect.any(Function));
  expect(factory.createDialog).toHaveBeenCalledWith(panel, shortcuts, ['F2']);
  const platform = new WebPlatform();
  bindings.notice('saved', platform, 'custom').show(document, 'ok');
  expect(factory.createHint).toHaveBeenCalledWith('saved', commands, overlays, expect.any(Function));
  expect(factory.createNotice).toHaveBeenCalledWith(platform, 'custom');
  expect(factory.bindNotice).toHaveBeenCalledWith(hint, view, expect.any(Function));
  expect(view.show).toHaveBeenCalledWith(document, 'ok');
  expect(document.querySelector('.custom')).toBeNull();
  bindings.dispose();
  bindings.dispose();
  expect(release).toHaveBeenCalledTimes(1);
});

it('defers the default binding factory until the host requests a built-in control', () => {
  const [commands, overlays, , shortcuts, , , , focus] = createWebToolbarPresentation();
  const create = jest.spyOn(defaultBindings, 'createToolbarBindingFactory');
  try {
    const surfaces = new WebToolbarSurfaceFactory();
    const bindings = new WebToolbarBindings(commands, overlays, shortcuts, focus);
    bindings.shortcut('custom', 10);
    expect(create).not.toHaveBeenCalled();
    bindings.panel('custom.panel');
    bindings.hint('custom.hint');
    expect(create).toHaveBeenCalledTimes(1);
    bindings.dispose();
    surfaces.createNotice(new WebPlatform(), 'custom');
    surfaces.createNotice(new WebPlatform(), 'another');
    expect(create).toHaveBeenCalledTimes(2);
  } finally {
    create.mockRestore();
  }
});
