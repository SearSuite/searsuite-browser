import type { InsertDocTableInput } from "@searsuite/sear-assembly-doc";

const rows = 8;
const columns = 10;

/** Mounts a size picker that previews a rectangle and submits only the chosen dimensions. */
export function mountDocTableSizePicker(
  trigger: HTMLButtonElement,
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
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function open(): void {
    highlight(0);
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const anchor = trigger.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    panel.style.left = Math.max(4, Math.min(anchor.left, window.innerWidth - box.width - 4)) + "px";
    panel.style.top = (anchor.bottom + box.height + 6 <= window.innerHeight
      ? anchor.bottom + 4 : Math.max(4, anchor.top - box.height - 4)) + "px";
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
      event.preventDefault();
      event.stopPropagation();
      close();
      trigger.focus();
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
