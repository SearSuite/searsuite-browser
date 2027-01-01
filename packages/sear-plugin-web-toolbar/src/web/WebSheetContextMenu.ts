import { SheetContextMenuAdapter } from '../SheetContextMenuAdapter';
import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { type I18nPlugin, type OverlayPlugin } from '@searsuite/sear-render';
import type { MenuOverlayAdapter } from '../MenuOverlayAdapter';
import { createWebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import { Platform } from '@searsuite/sear-foundation-platform';

const messages = {
  en: {
    'sheet.menu.copy': 'Copy',
    'sheet.menu.cut': 'Cut',
    'sheet.menu.paste': 'Paste',
    'sheet.menu.clear': 'Clear contents',
    'sheet.menu.hideRows': 'Hide rows',
    'sheet.menu.unhideRows': 'Unhide rows',
    'sheet.menu.insertRows': 'Insert rows above',
    'sheet.menu.deleteRows': 'Delete rows',
    'sheet.menu.hideColumns': 'Hide columns',
    'sheet.menu.unhideColumns': 'Unhide columns',
    'sheet.menu.insertColumns': 'Insert columns left',
    'sheet.menu.deleteColumns': 'Delete columns',
    'sheet.menu.format': 'Format cells',
  },
  zh: {
    'sheet.menu.copy': '复制',
    'sheet.menu.cut': '剪切',
    'sheet.menu.paste': '粘贴',
    'sheet.menu.clear': '清空内容',
    'sheet.menu.hideRows': '隐藏行',
    'sheet.menu.unhideRows': '取消隐藏行',
    'sheet.menu.insertRows': '在上方插入行',
    'sheet.menu.deleteRows': '删除行',
    'sheet.menu.hideColumns': '隐藏列',
    'sheet.menu.unhideColumns': '取消隐藏列',
    'sheet.menu.insertColumns': '在左侧插入列',
    'sheet.menu.deleteColumns': '删除列',
    'sheet.menu.format': '设置单元格格式',
  },
} as const;
const menuKey = 'sheet.contextMenu';

export type { SheetContextAction } from '../SheetContextMenuAdapter';
import type { SheetContextAction } from '../SheetContextMenuAdapter';

/** Browser menu for commands at a Sheet grid or header pointer location. */
export class WebSheetContextMenu extends SheetContextMenuAdapter {
  readonly #menu: MenuOverlayAdapter<HTMLElement>;
  readonly #i18n: I18nPlugin;
  readonly #releaseMessages: () => void;

  public constructor(platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin, i18n: I18nPlugin,
    overlay?: MenuOverlayAdapter<HTMLElement>) {
    super();
    this.#i18n = i18n;
    this.#releaseMessages = i18n.register({ key: menuKey, priority: 0, messages });
    this.#menu = overlay ?? createWebToolbarSurfaces().createOverlay(menuKey, platform, commands, overlays);
  }

  public open(x: number, y: number, actions: readonly SheetContextAction[]): void {
    const menu = document.createElement('div');
    menu.className = 'sear-sheet-context-menu';
    menu.setAttribute('role', 'menu');
    for (const action of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      if ('descriptor' in action) {
        button.textContent = action.descriptor.label;
        button.disabled = !action.descriptor.enabled;
      } else button.textContent = this.#i18n.text(action.label);
      button.addEventListener('click', () => { this.#menu.close(true); action.run(); });
      menu.appendChild(button);
    }
    this.#menu.open(menu, { x, y });
  }

  public close(): void {
    this.#menu.close();
  }

  public dispose(): void {
    this.#menu.dispose();
    this.#releaseMessages();
  }
}
