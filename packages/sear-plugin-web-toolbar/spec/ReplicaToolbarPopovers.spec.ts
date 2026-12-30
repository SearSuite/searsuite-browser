import { registerReplicaToolbarPopovers } from '../src/web/ReplicaToolbarPopovers';
import { createWebToolbarBindings } from './createWebToolbarPresentation';
import { createReplicaToolbarPopovers } from '../src/web/ReplicaToolbarPopovers';

describe('ReplicaToolbarPopovers keyboard navigation', () => {
  afterEach(() => document.body.replaceChildren());

  it('keeps submenu navigation and palette Escape local to the owning toolbar', () => {
    const open = () => {
      const anchor = document.createElement('button');
      const surface = document.createElement('canvas');
      document.body.append(anchor, surface);
      const bindings = createWebToolbarBindings(undefined, surface);
      const controls = createReplicaToolbarPopovers(registerReplicaToolbarPopovers(bindings));
      controls.open('numberFormat', anchor);
      const layer = document.getElementById(anchor.getAttribute('aria-controls')!)!;
      const press = (key: string) => document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
      press('ArrowDown');
      press('ArrowRight');
      return { anchor, controls, layer, press };
    };
    const first = open();
    const second = open();
    const selector = '[data-testid="toolbar-popover-numberFormat-number"]';
    expect(first.layer.querySelector(selector)).not.toBeNull();
    expect(second.layer.querySelector(selector)).not.toBeNull();
    second.press('ArrowLeft');
    expect(first.layer.querySelector(selector)).not.toBeNull();
    expect(second.layer.querySelector(selector)).toBeNull();
    expect(second.layer.contains(document.activeElement)).toBe(true);
    second.controls.close();
    second.anchor.focus();
    second.controls.open('fontColor', second.anchor);
    expect(second.press('Escape')).toBe(false);
    expect(second.anchor.getAttribute('aria-expanded')).toBe('false');
    expect(first.layer.isConnected).toBe(true);
    first.controls.close();
  });

  it('BUG-106 keeps arrow navigation inside the number-format menu and opens its submenu', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const controller = createReplicaToolbarPopovers(registerReplicaToolbarPopovers(createWebToolbarBindings()));
    expect(controller.open('numberFormat', anchor)).toBe(true);
    const menu = document.querySelector<HTMLElement>('[data-testid="toolbar-popover-numberFormat"]')!;
    expect(menu.getAttribute('role')).toBe('menu');
    expect(document.activeElement?.textContent).toContain('Auto');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement?.textContent).toContain('Number');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.querySelector('[data-testid="toolbar-popover-numberFormat-number"]')?.getAttribute('role'))
      .toBe('menu');
    expect(document.activeElement?.textContent).toContain('Integer');
    controller.close();
  });

  it('BUG-251 lets keyboard users activate a more-menu item and close with Escape', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const onSelect = jest.fn();
    const controller = createReplicaToolbarPopovers(registerReplicaToolbarPopovers(createWebToolbarBindings()));
    controller.open('more', anchor, onSelect);
    expect(document.querySelectorAll('[role="menuitem"]')).toHaveLength(5);
    expect(document.activeElement?.textContent).toContain('Find and replace');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement?.textContent).toContain('Protect range');
    expect(document.activeElement?.getAttribute('aria-disabled')).toBe('true');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSelect).not.toHaveBeenCalled();
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith('Find and replace');
    expect(document.querySelector('.sear-toolbar-popovers')).toBeNull();

    controller.open('more', anchor, onSelect);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.sear-toolbar-popovers')).toBeNull();
    expect(document.activeElement).toBe(anchor);
  });

  it('BUG-078 returns focus to the active text editor when a font color is chosen', () => {
    const anchor = document.createElement('button');
    const editor = document.createElement('input');
    document.body.append(anchor, editor);
    const controller = createReplicaToolbarPopovers(
      registerReplicaToolbarPopovers(createWebToolbarBindings()),
      undefined,
      () => editor.focus(),
    );
    const apply = jest.fn();
    anchor.focus();
    controller.open('fontColor', anchor, apply);
    document.querySelector<HTMLButtonElement>('[data-testid="toolbar-color-fontColor-Red"]')!.click();

    expect(apply).toHaveBeenCalledWith('Red', '#fe0300');
    expect(anchor.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(editor);
  });

  it('BUG-525 keeps validation menu arrows away from sheet input and closes on Escape', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const sheetKeydown = jest.fn();
    document.addEventListener('keydown', sheetKeydown);
    const controller = createReplicaToolbarPopovers(registerReplicaToolbarPopovers(createWebToolbarBindings()));
    expect(controller.open('dataValidation', anchor)).toBe(true);
    expect(document.activeElement?.textContent).toContain('Set rule');

    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowDown', bubbles: true, cancelable: true,
    }));
    expect(document.activeElement?.textContent).toContain('View all rules');
    expect(sheetKeydown).not.toHaveBeenCalled();

    const escape = new KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    });
    document.activeElement?.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(document.querySelector('.sear-toolbar-popovers')).toBeNull();
    expect(document.activeElement).toBe(anchor);
    expect(sheetKeydown).not.toHaveBeenCalled();
    document.removeEventListener('keydown', sheetKeydown);
  });

  it('keeps the menu open for IME Escape and keys already consumed by a control', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const controller = createReplicaToolbarPopovers(registerReplicaToolbarPopovers(createWebToolbarBindings()));
    controller.open('dataValidation', anchor);
    const item = document.activeElement!;
    const composition = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, isComposing: true });
    item.dispatchEvent(composition);
    expect(composition.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(item);
    const consumed = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    consumed.preventDefault();
    item.dispatchEvent(consumed);
    expect(anchor.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(item);
    controller.close();
  });
});
