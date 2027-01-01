const gridIcon = `<svg width="20" height="20" fill="none" viewBox="0 0 20 20"><g transform="translate(10 10) scale(1.2) translate(-10 -10)"><rect x="3.25" y="3.25" width="13.5" height="13.5" rx="1.25" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 7.5h13M3.5 12.5h13M7.5 3.5v13M12.5 3.5v13" stroke="currentColor" stroke-width="1.1"/></g></svg>`;

const plusIcon = `<svg width="20" height="20" fill="none" viewBox="0 0 20 20"><path d="M10 2.75v14.5M2.75 10h14.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/></svg>`;

const minusIcon = `<svg width="20" height="20" fill="none" viewBox="0 0 20 20"><path d="M2.75 10h14.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/></svg>`;

import { SheetStatusBarAdapter } from '../SheetStatusBarAdapter';
import type { SheetStatusBarModel } from '../SheetBottomBarModels';

/** Browser DOM adapter for the status and zoom segment of the bottom bar. */
export class WebSheetStatusBar extends SheetStatusBarAdapter<HTMLElement> {
  #root: HTMLElement | null = null;
  #apply: ((model: SheetStatusBarModel) => void) | undefined;

  public mount(target: HTMLElement, model: SheetStatusBarModel): void {
    this.destroy();
    const document = target.ownerDocument;
    const root = document.createElement('div');
    root.className = 'sear-sheet-bottom-bar__status-panel';

    const status = document.createElement('span');
    status.className = 'sear-sheet-bottom-bar__status';

    const grid = document.createElement('button');
    grid.type = 'button';
    grid.className = 'sear-sheet-bottom-bar__grid';
    grid.innerHTML = gridIcon;
    grid.addEventListener('click', () => model.onViewOptionsClick?.());

    const divider = document.createElement('span');
    divider.className = 'sear-sheet-bottom-bar__divider';

    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'sear-sheet-bottom-bar__zoom-button';
    minus.title = 'Zoom out';
    minus.innerHTML = minusIcon;
    minus.addEventListener('click', () => model.onZoomOutClick());

    const zoom = document.createElement('span');
    zoom.className = 'sear-sheet-bottom-bar__zoom-value';

    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'sear-sheet-bottom-bar__zoom-button';
    plus.title = 'Zoom in';
    plus.innerHTML = plusIcon;
    plus.addEventListener('click', () => model.onZoomInClick());

    // Pointer zoom must leave keyboard input with the active cell or formula bar.
    for (const button of [minus, plus]) button.addEventListener('mousedown', (event) => event.preventDefault());

    // Keep focused controls mounted across selection, zoom and highlight changes.
    this.#apply = (next) => {
      model = next;
      status.textContent = model.statusText;
      grid.title = model.focusHighlightEnabled === undefined ? 'View Options' : 'Highlight selected rows and columns';
      grid.setAttribute('aria-label', grid.title);
      if (model.focusHighlightEnabled === undefined) grid.removeAttribute('aria-pressed');
      else grid.setAttribute('aria-pressed', String(model.focusHighlightEnabled));
      grid.disabled = !model.onViewOptionsClick;
      minus.disabled = plus.disabled = !model.zoomEnabled;
      zoom.textContent = model.zoomText;
    };
    this.#apply(model);
    root.append(status, grid, divider, minus, zoom, plus);
    target.appendChild(root);
    this.#root = root;
  }

  public update(model: SheetStatusBarModel): void {
    this.#apply?.(model);
  }

  public destroy(): void {
    this.#root?.remove();
    this.#root = null;
    this.#apply = undefined;
  }
}
