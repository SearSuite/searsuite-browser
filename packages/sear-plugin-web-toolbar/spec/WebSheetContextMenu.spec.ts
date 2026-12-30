import { WebPlatform } from '@searsuite/sear-browser-adapters';
import { createWebToolbarPresentation } from './createWebToolbarPresentation';
import { WebMenuOverlay } from '../src/web/WebMenuOverlay';
import { WebSheetContextMenu } from '../src/web/WebSheetContextMenu';

describe('WebSheetContextMenu', () => {
  afterEach(() => document.body.replaceChildren());

  it('BUG-249 exposes range actions and disposes the menu after a command', () => {
    const run = jest.fn();
    const [commands, overlays, i18n] = createWebToolbarPresentation();
    const menu = new WebSheetContextMenu(new WebPlatform(), commands, overlays, i18n);
    menu.open(20, 30, [
      { label: 'sheet.menu.copy', run },
      { label: 'sheet.menu.deleteRows', run: jest.fn() },
    ]);
    const items = document.querySelectorAll<HTMLButtonElement>('.sear-sheet-context-menu [role="menuitem"]');
    expect(Array.from(items).map((item) => item.textContent)).toEqual(['Copy', 'Delete rows']);
    items[0].click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.sear-sheet-context-menu')).toBeNull();
  });

  it('BUG-935 keeps arrow navigation inside the menu and closes on Escape', () => {
    const platform = new WebPlatform();
    const before = document.createElement('input');
    document.body.append(before);
    before.focus();
    const [commands, overlays, i18n] = createWebToolbarPresentation();
    i18n.register({ key: 'host', priority: 10, locale: 'zh-CN' });
    const menu = new WebSheetContextMenu(platform, commands, overlays, i18n);
    menu.open(20, 30, [{ label: 'sheet.menu.copy', run: jest.fn() }, { label: 'sheet.menu.clear', run: jest.fn() }]);
    expect(document.activeElement?.textContent).toBe('复制');
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent).toBe('清空内容');
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(document.querySelector('.sear-sheet-context-menu')).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it('closes only the innermost panel on Escape and restores focus one level at a time', () => {
    const [commands, overlays] = createWebToolbarPresentation();
    const platform = new WebPlatform();
    const menu = new WebMenuOverlay('main', platform, commands, overlays);
    const submenu = new WebMenuOverlay('submenu', platform, commands, overlays);
    const trigger = document.createElement('button');
    document.body.append(trigger);
    const main = document.createElement('div');
    const nested = document.createElement('div');
    const parentItem = document.createElement('button');
    const childItem = document.createElement('button');
    main.append(parentItem);
    nested.append(childItem);
    const escape = () => document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    menu.open(main, trigger);
    submenu.open(nested, parentItem);
    expect(document.activeElement).toBe(childItem);
    expect(escape()).toBe(false);
    expect(nested.isConnected).toBe(false);
    expect(main.isConnected).toBe(true);
    expect(document.activeElement).toBe(parentItem);
    expect(escape()).toBe(false);
    expect(main.isConnected).toBe(false);
    expect(document.activeElement).toBe(trigger);
    submenu.dispose();
    menu.dispose();
  });
});
