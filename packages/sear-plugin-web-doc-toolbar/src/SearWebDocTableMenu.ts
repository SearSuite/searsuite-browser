import { CommandExecutionPhase } from "@searsuite/sear-assembly-commands";
import {
  ReadDocTableActionsQuery,
  type DocTableActionSelection,
} from "@searsuite/sear-assembly-doc";
import { DocTableSelectionMode } from "@searsuite/sear-domain-doc";
import {
  DocViewCapability,
  DocVirtualLayoutObservation,
  FocusDocCommand,
  ReadDocTableActionBoundsQuery,
  type DocEditor,
} from "@searsuite/sear-assembly-setup";

const triggerWidth = 22;
const triggerHeight = 20;
const triggerInset = 2;
const headerTriggerWidth = 16;

const styles = `
.sear-doc-table-menu { position: fixed; z-index: 1000; pointer-events: none; font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #263143; }
.sear-doc-table-menu[hidden], .sear-doc-table-menu [hidden] { display: none; }
.sear-doc-table-menu button { font: inherit; cursor: pointer; }
/* Align the chevron visually inside its rectangular hit area. */
.sear-doc-table-menu-trigger { display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: ${triggerWidth}px; height: ${triggerHeight}px; padding: 1px 0 0; border: 0; border-radius: 0; background: transparent; color: #666b73; pointer-events: auto; }
.sear-doc-table-menu[data-header="true"] .sear-doc-table-menu-trigger { padding: 0; }
.sear-doc-table-menu-trigger svg { max-width: 100%; max-height: 100%; }
.sear-doc-table-menu-trigger:hover, .sear-doc-table-menu-trigger[aria-expanded="true"] { color: #343942; }
.sear-doc-table-menu-trigger:focus-visible { outline: 2px solid #8299c5; outline-offset: 2px; }
.sear-doc-table-menu-panel { position: fixed; width: 190px; box-sizing: border-box; border: 1px solid #e2e7ef; border-radius: 10px; background: #fff; box-shadow: 0 8px 28px #23304426, 0 2px 6px #2330440d; padding: 5px; pointer-events: auto; }
.sear-doc-table-menu-title { padding: 6px 9px 5px; color: #697587; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.sear-doc-table-menu-panel button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: #263143; border-radius: 5px; padding: 8px 10px; }
.sear-doc-table-menu-panel button:hover:not(:disabled), .sear-doc-table-menu-panel button:focus-visible { background: #edf3ff; color: #315dd8; outline: none; }
.sear-doc-table-menu-panel button[data-destructive="true"] { color: #bd3037; border-top: 1px solid #e2e7ef; border-radius: 0 0 5px 5px; }
.sear-doc-table-menu-panel button[data-destructive="true"]:hover:not(:disabled) { color: #a82027; background: #fff0f0; }
.sear-doc-table-menu-panel button[data-destructive="true"] + button { border-top: 1px solid #e2e7ef; }
.sear-doc-table-menu-panel button:disabled { color: #a1a9b5; cursor: default; }
`;

/** Optional Web host control for the actions contributed by the Doc table plugin. */
export class SearWebDocTableMenu {
  readonly #editor: DocEditor;
  readonly #tableBlockActions: boolean;
  #root: HTMLElement | undefined;
  #trigger: HTMLButtonElement | undefined;
  #panel: HTMLElement | undefined;
  #style: HTMLStyleElement | undefined;
  #view: Element | undefined;
  #last: DocTableActionSelection | null = null;
  #frame: number | undefined;
  #pointerDown = false;
  readonly #disposers: (() => void)[] = [];

  /** Creates an optional host menu for the supplied assembled Doc editor. */
  public constructor(editor: DocEditor, options: { readonly tableBlockActions?: boolean } = {}) {
    this.#editor = editor;
    this.#tableBlockActions = options.tableBlockActions ?? false;
  }

  /** Mounts the menu onto the editor surface and subscribes to selection and layout changes. */
  public mount(): void {
    this.destroy();
    const { queries, commands, observations, services } = this.#editor;
    const view = services.get(DocViewCapability.Render)?.context.getRoot();
    if (
      !(view instanceof Element) ||
      !queries.has(ReadDocTableActionsQuery) ||
      !queries.has(ReadDocTableActionBoundsQuery)
    )
      return;
    this.#view = view;
    const document = view.ownerDocument;
    const root = document.createElement("div");
    root.className = "sear-doc-table-menu";
    root.hidden = true;
    root.innerHTML = `<button type="button" class="sear-doc-table-menu-trigger" aria-label="Table actions" title="Table actions" aria-haspopup="menu" aria-expanded="false">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button><div class="sear-doc-table-menu-panel" role="menu" aria-label="Cell actions" hidden></div>`;
    this.#root = root;
    this.#trigger = root.querySelector("button")!;
    this.#panel = root.querySelector<HTMLElement>('[role="menu"]')!;
    const style = document.createElement("style");
    style.textContent = styles;
    document.head.append(style);
    document.body.append(root);
    this.#style = style;

    root.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    root.addEventListener("mouseup", (event) => event.stopPropagation());
    this.#trigger.addEventListener("click", (event) => {
      if (this.#panel?.hidden) this.#open(event.detail === 0);
      else this.#close();
    });
    root.addEventListener("keydown", this.#onKeyDown);
    document.addEventListener("pointerdown", this.#onPointerDown, true);
    document.addEventListener("pointerup", this.#onPointerUp, true);
    document.addEventListener("pointercancel", this.#onPointerUp, true);
    window.addEventListener("keydown", this.#onEscape, true);
    window.addEventListener("resize", this.#schedule);
    window.addEventListener("scroll", this.#schedule, true);
    this.#disposers.push(
      () =>
        document.removeEventListener("pointerdown", this.#onPointerDown, true),
      () => document.removeEventListener("pointerup", this.#onPointerUp, true),
      () =>
        document.removeEventListener("pointercancel", this.#onPointerUp, true),
      () => window.removeEventListener("keydown", this.#onEscape, true),
      () => window.removeEventListener("resize", this.#schedule),
      () => window.removeEventListener("scroll", this.#schedule, true),
      commands.subscribe((event) => {
        if (event.phase === CommandExecutionPhase.Completed) this.#schedule();
      }),
      observations.subscribe(DocVirtualLayoutObservation, this.#schedule)
    );
    this.#update();
  }

  #schedule = (): void => {
    if (this.#frame !== undefined) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = undefined;
      this.#update();
    });
  };

  #onPointerDown = (event: PointerEvent): void => {
    if (this.#root?.contains(event.target as Node)) return;
    this.#close();
    this.#pointerDown = true;
    if (this.#root) this.#root.hidden = true;
  };

  #onPointerUp = (): void => {
    this.#pointerDown = false;
    this.#schedule();
  };

  #onEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || this.#panel?.hidden !== false) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.#close();
    this.#focusEditor();
  };

  #onKeyDown = (event: KeyboardEvent): void => {
    if (
      this.#panel?.hidden &&
      event.target === this.#trigger &&
      event.key === "ArrowDown"
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.#open(true);
      return;
    }
    if (
      this.#panel?.hidden !== false ||
      !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
    )
      return;
    const buttons = Array.from(
      this.#panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")
    );
    if (!buttons.length) return;
    event.preventDefault();
    event.stopPropagation();
    const current = buttons.indexOf(
      this.#panel.ownerDocument.activeElement as HTMLButtonElement
    );
    let index =
      event.key === "Home"
        ? 0
        : event.key === "End"
        ? buttons.length - 1
        : current + (event.key === "ArrowDown" ? 1 : -1);
    if (index < 0) index = buttons.length - 1;
    buttons[index % buttons.length].focus();
  };

  #update(): void {
    const { queries } = this.#editor;
    const root = this.#root,
      view = this.#view;
    if (!root || !view || this.#pointerDown) return;
    const target = queries.run(ReadDocTableActionsQuery, undefined);
    const bounds =
      target && queries.run(ReadDocTableActionBoundsQuery, target.selection);
    if (!target || !bounds) {
      root.hidden = true;
      this.#last = null;
      this.#close();
      return;
    }
    if (JSON.stringify(this.#last) !== JSON.stringify(target)) this.#close();
    this.#last = target;
    const surface = view.getBoundingClientRect();
    const left = surface.left + bounds.x;
    const right = left + bounds.width;
    const top = surface.top + bounds.y;
    const header = target.selection.mode === DocTableSelectionMode.Rows || target.selection.mode === DocTableSelectionMode.Columns;
    root.dataset["header"] = String(header);
    const width = header ? Math.min(headerTriggerWidth, bounds.width) : triggerWidth;
    const height = header ? Math.min(triggerHeight, bounds.height) : triggerHeight;
    if (this.#trigger) {
      this.#trigger.style.width = `${width}px`;
      this.#trigger.style.height = `${height}px`;
    }
    const x = Math.max(
      left,
      Math.min(
        right - width - triggerInset,
        window.innerWidth - width
      )
    );
    const y = Math.max(
      top,
      Math.min(
        header ? top + (bounds.height - height) / 2 : top + triggerInset,
        top + bounds.height - height,
        window.innerHeight - height
      )
    );
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
    root.hidden = false;
    this.#positionPanel();
  }

  #open(focus = false): void {
    if (!this.#last || !this.#panel || !this.#trigger) return;
    const document = this.#panel.ownerDocument;
    const title = document.createElement("div");
    title.className = "sear-doc-table-menu-title";
    const mode = this.#last.selection.mode;
    const label = mode === DocTableSelectionMode.Rows ? "Row actions" : mode === DocTableSelectionMode.Columns ? "Column actions" : "Cell actions";
    title.textContent = label;
    this.#panel.setAttribute("aria-label", label);
    this.#panel.replaceChildren(title);
    for (const action of this.#last.actions) {
      if (action.wholeTable && !this.#tableBlockActions) continue;
      const command = this.#editor.commands
        .getRegisteredCommands()
        .find((entry) => entry.id === action.commandId);
      if (!command) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.textContent = action.label;
      button.disabled = !action.enabled;
      if (action.destructive) button.dataset["destructive"] = "true";
      button.addEventListener("click", () => {
        const current = this.#editor.queries.run(
          ReadDocTableActionsQuery,
          undefined
        );
        if (
          JSON.stringify(current) !== JSON.stringify(this.#last) ||
          !current?.actions.some(
            (entry) => entry.commandId === action.commandId && entry.enabled
          )
        ) {
          this.#close();
          this.#schedule();
          return;
        }
        this.#close();
        this.#editor.commands.run(command, undefined);
        this.#focusEditor();
        this.#schedule();
      });
      this.#panel.append(button);
    }
    this.#panel.hidden = false;
    this.#trigger.setAttribute("aria-expanded", "true");
    this.#positionPanel();
    if (focus)
      this.#panel
        .querySelector<HTMLButtonElement>("button:not(:disabled)")
        ?.focus();
  }

  #positionPanel(): void {
    if (this.#panel?.hidden !== false || !this.#trigger) return;
    const trigger = this.#trigger.getBoundingClientRect();
    const { width, height } = this.#panel.getBoundingClientRect();
    const x = Math.min(trigger.left, window.innerWidth - width - 8);
    const y =
      trigger.bottom + height + 6 > window.innerHeight
        ? trigger.top - height - 6
        : trigger.bottom + 6;
    this.#panel.style.left = `${Math.max(8, x)}px`;
    this.#panel.style.top = `${Math.max(8, y)}px`;
  }

  #close(): void {
    if (this.#panel) this.#panel.hidden = true;
    this.#trigger?.setAttribute("aria-expanded", "false");
  }

  #focusEditor(): void {
    if (this.#editor.commands.has(FocusDocCommand))
      this.#editor.commands.run(FocusDocCommand, undefined);
  }

  /** Disposes listeners, pending animation work and menu DOM elements. */
  public destroy(): void {
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    this.#disposers.splice(0).forEach((dispose) => dispose());
    this.#root?.remove();
    this.#style?.remove();
    this.#root = undefined;
    this.#trigger = undefined;
    this.#panel = undefined;
    this.#style = undefined;
    this.#view = undefined;
    this.#last = null;
    this.#pointerDown = false;
  }
}
