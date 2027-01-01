import type { WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
const layersIcon = `<svg width="20" height="20" fill="none" viewBox="0 0 20 20"><g transform="translate(10 10) scale(1.08) translate(-10 -10)"><path d="M10 2.25 2.75 5.9 10 9.55l7.25-3.65L10 2.25Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="m3 9.4 7 3.5 7-3.5M3 13l7 3.5 7-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

const plusIcon = `<svg width="20" height="20" fill="none" viewBox="0 0 20 20"><path d="M10 2.75v14.5M2.75 10h14.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/></svg>`;

import { WorkbookTabDragPhase } from '@searsuite/sear-assembly-workbook-kernel';
import { SheetTabBarAdapter } from '../SheetTabBarAdapter';
import type { SheetTabBarModel } from '../SheetBottomBarModels';

/** Browser DOM adapter for the sheet tabs segment of the bottom bar. */
export class WebSheetTabBar extends SheetTabBarAdapter<HTMLElement, KeyboardEvent> {
  #container: HTMLElement | null = null;
  #root: HTMLElement | null = null;
  #model: SheetTabBarModel | null = null;
  #contextMenu: HTMLElement | null = null;
  #menu: WebToolbarPanel | undefined;
  #contextMenuAnchor: HTMLElement | null = null;
  readonly #dismissContextMenuOnPointerDown = (event: Event) => {
    if (!this.#contextMenu?.contains(event.target as Node) && !this.#contextMenuAnchor?.contains(event.target as Node))
      this.#closeContextMenu();
  };
  readonly #dismissContextMenuOnEscape = (event: KeyboardEvent) => {
    if (this.#menu) this.#menu.handleEscape(event);
    else if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
      event.preventDefault();
      this.#closeContextMenu();
    }
  };

  readonly #actions: HTMLElement | undefined;

  /** Optional host controls displayed between Add Sheet and the sheet tabs. */
  constructor(actions?: HTMLElement) {
    super();
    this.#actions = actions;
  }

  /** Binds the current Sheet's menu stack, releasing the previous editor's menu first. */
  public bindMenu(menu: WebToolbarPanel | undefined): void {
    if (this.#menu === menu) return;
    this.#closeContextMenu();
    this.#menu = menu;
  }

  public getFocusedSheetId(): string | undefined {
    const focused = this.#root?.ownerDocument.activeElement;
    return focused && this.#root?.contains(focused) ? (focused as HTMLElement).dataset['sheetId'] : undefined;
  }

  public focusSheetTab(sheetId: string): void {
    if (!this.#root) return;
    Array.from(this.#root.querySelectorAll<HTMLButtonElement>('button[data-sheet-id]'))
      .find((tab) => tab.dataset['sheetId'] === sheetId)
      ?.focus();
  }

  public mount(target: HTMLElement, model: SheetTabBarModel): void {
    this.#container = target;
    this.#model = model;
    this.#render();
  }

  public update(model: SheetTabBarModel): void {
    this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Cancel });
    this.#model = model;
    this.#render();
  }

  public destroy(): void {
    this.#closeContextMenu();
    this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Cancel });
    if (this.#root?.parentNode) {
      this.#root.parentNode.removeChild(this.#root);
    }
    this.#root = null;
    this.#container = null;
    this.#model = null;
  }

  #render(): void {
    if (!this.#container || !this.#model) return;
    const model = this.#model;
    this.#closeContextMenu();
    const document = this.#container.ownerDocument;
    const root = document.createElement('div');
    root.className = 'sear-sheet-bottom-bar__tabs-panel';

    const sheets = document.createElement('button');
    sheets.type = 'button';
    sheets.className = 'sear-sheet-bottom-bar__icon-button';
    sheets.title = 'Sheets';
    sheets.setAttribute('aria-haspopup', 'menu');
    sheets.setAttribute('aria-expanded', 'false');
    sheets.innerHTML = layersIcon;
    sheets.addEventListener('click', () => {
      if (this.#contextMenuAnchor === sheets) this.#closeContextMenu();
      else this.#openSheetsMenu(sheets);
    });

    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'sear-sheet-bottom-bar__add';
    add.title = 'Add Sheet';
    add.innerHTML = plusIcon;
    add.addEventListener('click', model.onAddSheetClick);

    const tabs = document.createElement('div');
    tabs.className = 'sear-sheet-bottom-bar__tabs';
    tabs.addEventListener('wheel', (event) => {
      if (!event.deltaX || Math.abs(event.deltaY) > Math.abs(event.deltaX)) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? tabs.clientWidth : 1;
      const previous = tabs.scrollLeft;
      tabs.scrollLeft = Math.max(0, Math.min(tabs.scrollWidth - tabs.clientWidth, previous + event.deltaX * unit));
      if (tabs.scrollLeft !== previous) event.preventDefault();
    }, { passive: false });

    model.sheets.forEach((sheet) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = sheet.active
        ? 'sear-sheet-bottom-bar__tab sear-sheet-bottom-bar__tab--active'
        : 'sear-sheet-bottom-bar__tab';
      tab.textContent = sheet.name;
      tab.title = sheet.name;
      tab.dataset['sheetId'] = sheet.id;
      if (sheet.active) tab.setAttribute('aria-current', 'page');
      if (sheet.color) tab.style.setProperty('--sear-sheet-tab-color', sheet.color);
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.#model?.onCancelCut) {
          this.#model.onCancelCut();
          return;
        }
        if (!this.#model?.onHistory || event.altKey || !(event.metaKey || event.ctrlKey)) return;
        const key = event.key.toLowerCase();
        if (key !== 'z' && key !== 'y') return;
        event.preventDefault();
        event.stopPropagation();
        this.#model.onHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
      });
      tab.addEventListener('click', () => this.#model?.onActivateSheetClick(sheet.id));
      if (model.onRenameSheet) {
        const beginRename = () => {
          const input = document.createElement('input');
          input.className = 'sear-sheet-bottom-bar__rename';
          input.dataset['sheetId'] = sheet.id;
          input.setAttribute('aria-label', `Rename sheet ${sheet.name}`);
          input.value = sheet.name;
          const restoreTab = (blur?: FocusEvent) => {
            if (!input.isConnected) return;
            input.removeEventListener('blur', restoreTab);
            input.replaceWith(tab);
            if (!blur) tab.focus();
          };
          input.addEventListener('input', () => input.setCustomValidity(''));
          input.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') { event.stopPropagation(); restoreTab(); return; }
            if (event.key !== 'Enter') return;
            event.preventDefault();
            event.stopPropagation();
            const error = this.#model?.onRenameSheet?.(sheet.id, input.value);
            if (error) { input.setCustomValidity(error); input.reportValidity(); }
            else restoreTab();
          });
          input.addEventListener('blur', restoreTab);
          tab.replaceWith(input);
          input.focus();
          input.select();
        };
        tab.addEventListener('dblclick', beginRename);
        tab.addEventListener('keydown', (event) => {
          if (event.key === 'F2') { event.preventDefault(); event.stopPropagation(); beginRename(); }
        });
        tab.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          this.#openContextMenu(tab, sheet.id, sheet.name, beginRename);
        });
      }
      if (model.onTabDrag) {
        tab.draggable = true;
        tab.addEventListener('dragstart', (event) => {
          this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Begin, sheetId: sheet.id });
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', sheet.id);
          }
        });
        tab.addEventListener('dragover', (event) => {
          const before = event.clientX < tab.getBoundingClientRect().left + tab.offsetWidth / 2;
          const preview = this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Update, targetSheetId: sheet.id, before });
          if (!preview) return;
          event.preventDefault();
          tab.classList.toggle('sear-sheet-bottom-bar__tab--drop-before', before);
          tab.classList.toggle('sear-sheet-bottom-bar__tab--drop-after', !before);
        });
        tab.addEventListener('dragleave', () => {
          tab.classList.remove('sear-sheet-bottom-bar__tab--drop-before', 'sear-sheet-bottom-bar__tab--drop-after');
        });
        tab.addEventListener('drop', (event) => {
          event.preventDefault();
          const before = event.clientX < tab.getBoundingClientRect().left + tab.offsetWidth / 2;
          this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Release, targetSheetId: sheet.id, before });
          tab.classList.remove('sear-sheet-bottom-bar__tab--drop-before', 'sear-sheet-bottom-bar__tab--drop-after');
        });
        tab.addEventListener('dragend', () => {
          this.#model?.onTabDrag?.({ phase: WorkbookTabDragPhase.Cancel });
          tabs.querySelectorAll('.sear-sheet-bottom-bar__tab--drop-before, .sear-sheet-bottom-bar__tab--drop-after')
            .forEach((node) => node.classList.remove('sear-sheet-bottom-bar__tab--drop-before', 'sear-sheet-bottom-bar__tab--drop-after'));
        });
      }
      tabs.appendChild(tab);
    });

    root.append(sheets, add);
    if (this.#actions) root.appendChild(this.#actions);
    root.appendChild(tabs);
    if (this.#root?.parentNode === this.#container) this.#root.replaceWith(root);
    else {
      this.#root?.remove();
      this.#container.appendChild(root);
    }
    this.#root = root;
  }

  #openSheetsMenu(anchor: HTMLElement): void {
    this.#closeContextMenu();
    const doc = anchor.ownerDocument;
    const menu = doc.createElement('div');
    menu.className = 'sear-sheet-bottom-bar__context-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Sheets');
    const rect = anchor.getBoundingClientRect();
    menu.style.left = `${Math.max(4, rect.left)}px`;
    menu.style.bottom = `${Math.max(4, doc.defaultView!.innerHeight - rect.top + 4)}px`;
    for (const sheet of this.#model?.sheets ?? []) {
      const item = doc.createElement('button');
      item.type = 'button';
      item.textContent = sheet.name;
      item.setAttribute('role', 'menuitem');
      if (sheet.active) item.setAttribute('aria-current', 'page');
      item.addEventListener('click', () => {
        this.#closeContextMenu();
        this.#model?.onActivateSheetClick(sheet.id);
      });
      menu.appendChild(item);
    }
    this.#mountMenu(menu, anchor);
    menu.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
  }

  #openContextMenu(tab: HTMLElement, sheetId: string, name: string, beginRename: () => void): void {
    this.#closeContextMenu();
    const doc = tab.ownerDocument;
    const menu = doc.createElement('div');
    menu.className = 'sear-sheet-bottom-bar__context-menu';
    menu.setAttribute('role', 'menu');
    const rect = tab.getBoundingClientRect();
    menu.style.left = `${Math.max(4, rect.left)}px`;
    menu.style.bottom = `${Math.max(4, doc.defaultView!.innerHeight - rect.top + 4)}px`;
    const rename = doc.createElement('button');
    rename.type = 'button'; rename.textContent = 'Rename'; rename.setAttribute('role', 'menuitem');
    rename.addEventListener('click', () => { this.#closeContextMenu(); beginRename(); });
    menu.appendChild(rename);
    if (this.#model?.onMoveSheet) {
      const index = this.#model.sheets.findIndex((sheet) => sheet.id === sheetId);
      for (const [label, offset, before] of [['Move left', -1, true], ['Move right', 1, false]] as const) {
        const move = doc.createElement('button');
        move.type = 'button'; move.textContent = label; move.setAttribute('role', 'menuitem');
        const neighbor = this.#model.sheets[index + offset];
        move.disabled = !neighbor;
        move.addEventListener('click', () => {
          this.#closeContextMenu();
          if (neighbor) this.#model?.onMoveSheet?.(sheetId, neighbor.id, before);
        });
        menu.appendChild(move);
      }
    }
    if (this.#model?.onDeleteSheet) {
      const remove = doc.createElement('button');
      remove.type = 'button'; remove.textContent = 'Delete sheet'; remove.setAttribute('role', 'menuitem');
      remove.disabled = this.#model.sheets.length <= 1;
      remove.addEventListener('click', () => {
        const message = doc.createElement('span');
        message.textContent = `Delete sheet "${name}"?`;
        const cancel = doc.createElement('button');
        cancel.type = 'button'; cancel.textContent = 'Cancel';
        cancel.addEventListener('click', () => this.#closeContextMenu());
        const confirm = doc.createElement('button');
        confirm.type = 'button'; confirm.textContent = 'Delete';
        confirm.addEventListener('click', () => {
          this.#closeContextMenu();
          this.#model?.onDeleteSheet?.(sheetId);
        });
        menu.replaceChildren(message, cancel, confirm);
        confirm.focus();
      });
      menu.appendChild(remove);
    }
    this.#mountMenu(menu, tab);
    rename.focus();
  }

  #mountMenu(menu: HTMLElement, anchor: HTMLElement): void {
    const doc = anchor.ownerDocument;
    this.#menu?.open(() => this.#removeMenu(), () => anchor.focus({ preventScroll: true }));
    doc.body.appendChild(menu);
    this.#contextMenu = menu;
    this.#contextMenuAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    doc.addEventListener('pointerdown', this.#dismissContextMenuOnPointerDown);
    menu.addEventListener('keydown', this.#dismissContextMenuOnEscape);
  }

  #closeContextMenu(): void {
    if (!this.#contextMenu) return;
    if (this.#menu) this.#menu.close();
    else this.#removeMenu();
  }

  #removeMenu(): void {
    this.#contextMenuAnchor?.setAttribute('aria-expanded', 'false');
    this.#contextMenu?.ownerDocument.removeEventListener('pointerdown', this.#dismissContextMenuOnPointerDown);
    this.#contextMenu?.removeEventListener('keydown', this.#dismissContextMenuOnEscape);
    this.#contextMenu?.remove();
    this.#contextMenuAnchor = null;
    this.#contextMenu = null;
  }
}
