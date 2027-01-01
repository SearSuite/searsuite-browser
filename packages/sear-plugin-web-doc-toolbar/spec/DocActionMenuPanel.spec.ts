import { WebDocActionPanel } from '../src';
import { CloseOverlayCommand, OpenOverlayCommand } from '@searsuite/sear-render';
import { createWebToolbarPresentation } from '../../sear-plugin-web-toolbar/spec/createWebToolbarPresentation';
import { navigateDocActionPanel } from '../src/web/DocActionMenuPanel';

it('routes only an unhandled Escape from the top Doc menu portal to the editor that owns it', () => {
  const [commands, overlays] = createWebToolbarPresentation();
  const restore = jest.fn();
  const close = jest.fn();
  const panel = document.createElement('div');
  const button = document.createElement('button');
  const select = document.createElement('select');
  panel.append(button, select);
  const key = 'doc.table.actions';
  overlays.register({ key, priority: 100, onClose: close, restoreFocus: restore });
  overlays.register({ key: 'nested', priority: 200, onClose: jest.fn() });
  commands.run(OpenOverlayCommand, key);
  commands.run(OpenOverlayCommand, 'nested');
  const escape = (target: Element, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }));
  panel.addEventListener('keydown', (event) => navigateDocActionPanel(panel, event, commands, key));
  expect(escape(button)).toBe(true);
  expect(overlays.active).toBe('nested');
  commands.run(CloseOverlayCommand, { key: 'nested' });
  expect(escape(button, { isComposing: true })).toBe(true);
  expect(escape(select)).toBe(true);
  button.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
  expect(escape(button)).toBe(false);
  expect(overlays.active).toBe(key);
  expect(close).not.toHaveBeenCalled();
  expect(restore).not.toHaveBeenCalled();
  expect(escape(button)).toBe(false);
  expect(overlays.active).toBeUndefined();
  expect(close).toHaveBeenCalledTimes(1);
  expect(restore).toHaveBeenCalledTimes(1);
});

it('owns radio state, leading controls and focus without exposing its button layout', () => {
  const actions = new WebDocActionPanel();
  const panel = document.createElement('div');
  document.body.append(panel);
  const leading = document.createElement('select');
  const entries = [
    { label: 'Top', enabled: false, checked: false },
    { label: 'Center', enabled: true, checked: true },
  ];
  try {
    actions.render(panel, 'Align', entries, jest.fn(), leading);
    const items = panel.querySelectorAll('[role="menuitemradio"]');
    expect(leading.nextElementSibling).toBe(items[0]);
    expect(items[0].getAttribute('aria-checked')).toBe('false');
    expect(items[1].getAttribute('aria-checked')).toBe('true');
    actions.focusFirst(panel);
    expect(document.activeElement).toBe(items[1]);
  } finally {
    panel.remove();
  }
});

it('keeps inherited Doc control registration and ownership on the same panel', () => {
  class Actions extends WebDocActionPanel {
    readonly #controls = new Set<Element>();
    public override register(control: Element) {
      this.#controls.add(control);
      return () => { this.#controls.delete(control); };
    }
    public override owns(target: EventTarget | null) {
      return target instanceof Element && this.#controls.has(target);
    }
  }
  const panel: WebDocActionPanel = new Actions();
  const surface = document.createElement('div');
  const control = document.createElement('button');
  const release = panel.register(control, surface);
  expect(panel.owns(control, surface)).toBe(true);
  expect(new WebDocActionPanel().owns(control, surface)).toBe(false);
  release();
  expect(panel.owns(control, surface)).toBe(false);
});
