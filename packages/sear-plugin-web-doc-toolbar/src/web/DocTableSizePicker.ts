import { DocTableSizePickerAdapter } from '../DocTableSizePickerAdapter';
import type { WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
import { placeOverlay } from '@searsuite/sear-render';
import type { InsertDocTableInput } from "@searsuite/sear-assembly-doc";

const rows = 8;
const columns = 10;

/** Mounts a size picker that previews a rectangle and submits only the chosen dimensions. */
function bindPicker(
  trigger: HTMLButtonElement,
  overlay: WebToolbarPanel,
  insert: (size: InsertDocTableInput) => void
): { close(): void; destroy(): void } {
  const document = trigger.ownerDocument;
  const window = document.defaultView!;
  const panel = document.createElement("div");
  panel.className = "sear-doc-table-picker";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Insert table");
  panel.hidden = true;
  const label = document.createElement("output");
  const grid = document.createElement("div");
  grid.className = "sear-doc-table-picker-grid";
  panel.append(label, grid);
  document.body.append(panel);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");

  const cells: HTMLButtonElement[] = [];
  let active = 0;
  function highlight(index: number): void {
    active = index;
    const row = Math.floor(index / columns);
    const column = index % columns;
    label.textContent = (row + 1) + " × " + (column + 1);
    cells.forEach((cell, i) => {
      cell.dataset["highlighted"] = String(Math.floor(i / columns) <= row && i % columns <= column);
      cell.tabIndex = i === active ? 0 : -1;
    });
  }
  function close(): void {
    overlay.close();
  }
  function hide(): void {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function open(): void {
    overlay.open(hide, () => trigger.focus({ preventScroll: true }));
    highlight(0);
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const anchor = trigger.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const point = placeOverlay(anchor, box, { width: window.innerWidth, height: window.innerHeight }, { gap: 4, inset: 4 });
    panel.style.left = point.x + "px";
    panel.style.top = point.y + "px";
    cells[0].focus({ preventScroll: true });
  }
  for (let row = 1; row <= rows; row++) {
    for (let column = 1; column <= columns; column++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.setAttribute("aria-label", row + " rows, " + column + " columns");
      const index = cells.length;
      cells.push(cell);
      cell.addEventListener("pointerenter", () => cell.focus({ preventScroll: true }));
      cell.addEventListener("focus", () => highlight(index));
      cell.addEventListener("click", () => {
        close();
        if (!trigger.disabled) insert({ rows: row, columns: column, selectInsertedTable: true });
      });
      grid.append(cell);
    }
  }
  const toggle = () => panel.hidden ? open() : close();
  const outside = (event: PointerEvent) => {
    if (!panel.contains(event.target as Node) && !trigger.contains(event.target as Node)) close();
  };
  const keyboard = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      overlay.handleEscape(event);
      return;
    }
    if (event.key === "Tab") {
      close();
      trigger.focus();
      return;
    }
    const row = Math.floor(active / columns);
    const column = active % columns;
    const movements: Record<string, number> = {
      ArrowUp: row > 0 ? -columns : 0,
      ArrowDown: row + 1 < rows ? columns : 0,
      ArrowLeft: column > 0 ? -1 : 0,
      ArrowRight: column + 1 < columns ? 1 : 0,
    };
    const movement = movements[event.key];
    if (movement === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    cells[active + movement].focus();
  };
  trigger.addEventListener("click", toggle);
  panel.addEventListener("keydown", keyboard);
  document.addEventListener("pointerdown", outside, true);
  window.addEventListener("resize", close);
  return {
    close,
    destroy() {
      close();
      trigger.removeEventListener("click", toggle);
      panel.removeEventListener("keydown", keyboard);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", close);
      panel.remove();
    },
  };
}

export class WebDocTableSizePicker extends DocTableSizePickerAdapter {
  readonly #picker: DocTableSizePickerAdapter;

  public constructor(...args: Parameters<typeof bindPicker>) {
    super();
    this.#picker = bindPicker(...args);
  }

  public close(): void { this.#picker.close(); }
  public destroy(): void { this.#picker.destroy(); }
}
