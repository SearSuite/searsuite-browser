import { RenderInvalidationPlugin, type RenderInvalidation } from '@searsuite/sear-render-scroll';
import { PluginKey } from '@searsuite/sear-assembly-plugin';
import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { I18nPlugin, OpenOverlayCommand, OverlayPlugin } from '@searsuite/sear-render';
import { CELL_BORDER_MENU_CSS, CELL_FILL_PALETTE_CSS, ToolbarControlFactory, ToolbarSurfaceFactory, resolveToolbarSurfaces, type WebToolbarControls, type WebToolbarSurfaces } from '@searsuite/sear-plugin-web-toolbar';
import { docActionPanelStyles } from './DocActionPanelStyles';
import { createWebDocActions, type WebDocActions } from './createWebDocControls';
import { DocActionPanelAdapter } from '../DocActionPanelAdapter';
import { DocTableMenuAdapter } from '../DocTableMenuAdapter';
import { CommandExecutionPhase, PresentationCommandBus } from "@searsuite/sear-assembly-commands";
import {
  ReadDocTableActionsQuery,
  FormatDocTableCellsCommand,
  SheetVerticalAlignment,
  type DocTableCellFormatInput,
  type SheetCellFill,
  type DocTableActionSelection,
} from "@searsuite/sear-assembly-doc";
import { DocTableCellFormatAttribute, DocTableSelectionMode } from "@searsuite/sear-domain-doc";
import {
  type DocViewRuntime,
  type DocViewRuntimeContext,
  DocVirtualLayoutObservation,
  FocusDocCommand,
  ReadDocTableActionBoundsQuery,
  ReadRenderedDocTableCellAlignmentQuery,
} from "@searsuite/sear-assembly-setup";

const triggerWidth = 22;
const triggerHeight = 20;
const triggerInset = 2;
const headerTriggerWidth = 16;

const formatActions = [
  { attribute: DocTableCellFormatAttribute.Fill, label: 'Cell background color', enabled: true },
  { attribute: DocTableCellFormatAttribute.Border, label: 'Borders', enabled: true },
  { attribute: DocTableCellFormatAttribute.VerticalAlignment, label: 'Vertical alignment', enabled: true },
] as const;

const styles = `
${CELL_BORDER_MENU_CSS}
${CELL_FILL_PALETTE_CSS}
.sear-doc-table-menu { position: fixed; z-index: 1000; pointer-events: none; font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #263143; }
.sear-doc-table-menu[hidden], .sear-doc-table-menu [hidden] { display: none; }
.sear-doc-table-menu button { font: inherit; cursor: pointer; }
/* Align the chevron visually inside its rectangular hit area. */
.sear-doc-table-menu-trigger { display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: ${triggerWidth}px; height: ${triggerHeight}px; padding: 1px 0 0; border: 0; border-radius: 0; background: transparent; color: #666b73; pointer-events: auto; }
.sear-doc-table-menu[data-header="true"] .sear-doc-table-menu-trigger { padding: 0; }
.sear-doc-table-menu-trigger svg { max-width: 100%; max-height: 100%; }
.sear-doc-table-menu-trigger:hover, .sear-doc-table-menu-trigger[aria-expanded="true"] { color: #343942; }
.sear-doc-table-menu-trigger:focus-visible { outline: 2px solid #8299c5; outline-offset: 2px; }
${docActionPanelStyles}
.sear-doc-table-menu-panel[data-format="true"] { width: max-content; min-width: 170px; max-width: calc(100vw - 16px); }
.sear-doc-table-menu-panel .sear-toolbar-color-swatch { width: 20px; height: 20px; padding: 0; border: 1px solid #16192024; }
.sear-doc-table-menu-panel .sear-toolbar-color-swatch:hover, .sear-doc-table-menu-panel .sear-toolbar-color-swatch:focus-visible { outline: 2px solid #386ef6; }
.sear-doc-table-menu-panel .sear-cell-border-menu { position: static; border: 0; box-shadow: none; }
.sear-doc-table-menu-panel [aria-checked="true"]::after { content: '✓'; margin-inline-start: 20px; color: #315dd8; }
`;

/** Optional Web host control for the actions contributed by the Doc table plugin. */
@Injectable()
export class WebDocTableMenu extends DocTableMenuAdapter {
  readonly #actionsPanel: WebDocActions;
  /** DI token for the document's table action menu. */
  public static readonly symbol = Symbol.for('WebDocTableMenu');
  #editor!: DocViewRuntime;
  #presentation!: PresentationCommandBus;
  #i18n!: I18nPlugin;
  #root: HTMLElement | undefined;
  #trigger: HTMLButtonElement | undefined;
  #panel: HTMLElement | undefined;
  #style: HTMLStyleElement | undefined;
  #view: Element | undefined;
  #last: DocTableActionSelection | null = null;
  #frame: RenderInvalidation | undefined;
  #pointerDown = false;
  #releasePoint: { x: number; y: number } | undefined;
  #releaseTimer: number | undefined;
  readonly #surfaces: WebToolbarSurfaces;
  readonly #border: ReturnType<WebToolbarSurfaces['createBorderPanel']>;
  readonly #disposers: (() => void)[] = [];

  /** Create the menu plugin before mounting it on a document surface. */
  public constructor(
    @Inject(DocActionPanelAdapter.symbol, { optional: true }) actions?: WebDocActions,
    @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
    @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls,
  ) {
    super(new PluginKey('WebDocTableMenu'));
    this.#actionsPanel = actions ?? createWebDocActions();
    this.#surfaces = resolveToolbarSurfaces(surfaces, controls);
    this.#border = this.#surfaces.createBorderPanel();
  }

  /** Mounts one menu in the editor's presentation and owns its native listeners. */
  public start({ container, runtime }: DocViewRuntimeContext): void {
    this.#editor = runtime;
    const { queries, commands, observations } = runtime;
    const view = runtime.render.context.getRoot();
    if (
      typeof Element === 'undefined' || !(view instanceof Element) ||
      !queries.has(ReadDocTableActionsQuery) ||
      !queries.has(ReadDocTableActionBoundsQuery)
    )
      return;
    this.#presentation = container.resolve(PresentationCommandBus.symbol);
    this.#i18n = container.resolve(I18nPlugin.symbol);
    const overlays = container.resolve<OverlayPlugin>(OverlayPlugin.symbol);
    this.#disposers.push(
      overlays.register({
        key: this.key.key, priority: 100,
        onClose: () => {
          if (this.#panel) this.#panel.hidden = true;
          this.#trigger?.setAttribute('aria-expanded', 'false');
        },
        restoreFocus: () => this.#focusEditor(),
      }),
      this.#i18n.register({ key: this.key.key, priority: 0, messages: {
        en: {
          'doc.table.actions': 'Table actions', 'doc.table.rowActions': 'Row actions',
          'doc.table.columnActions': 'Column actions', 'doc.table.cellActions': 'Cell actions',
        },
        zh: {
          'doc.table.actions': '表格操作', 'doc.table.rowActions': '行操作',
          'doc.table.columnActions': '列操作', 'doc.table.cellActions': '单元格操作',
        },
      } }),
    );
    this.#frame = container.resolve<RenderInvalidationPlugin>(RenderInvalidationPlugin.symbol).register({
      key: this.key.key, priority: -10, render: () => this.#update(),
    });
    this.#view = view;
    const document = view.ownerDocument;
    const root = document.createElement("div");
    root.className = "sear-doc-table-menu";
    root.hidden = true;
    root.innerHTML = `<button type="button" class="sear-doc-table-menu-trigger" aria-haspopup="menu" aria-expanded="false">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button><div class="sear-doc-table-menu-panel sear-doc-action-panel" role="menu" hidden></div>`;
    this.#root = root;
    this.#trigger = root.querySelector("button")!;
    this.#trigger.title = this.#i18n.text('doc.table.actions');
    this.#trigger.setAttribute('aria-label', this.#trigger.title);
    this.#panel = root.querySelector<HTMLElement>('[role="menu"]')!;
    const style = document.createElement("style");
    style.textContent = styles;
    document.head.append(style);
    document.body.append(root);
    this.#style = style;
    this.#disposers.push(this.#actionsPanel.register(root, view));

    root.addEventListener("mousedown", (event) => {
      if (!(event.target instanceof HTMLElement && event.target.closest('input, select'))) event.preventDefault();
      event.stopPropagation();
    });
    root.addEventListener("mouseup", (event) => event.stopPropagation());
    this.#trigger.addEventListener("click", (event) => {
      if (this.#panel?.hidden) this.#open(event.detail === 0);
      else this.#close();
    });
    root.addEventListener("keydown", this.#onKeyDown);
    document.addEventListener("pointerdown", this.#onPointerDown, true);
    document.addEventListener("pointermove", this.#onPointerMove, true);
    document.addEventListener("pointerup", this.#onPointerUp, true);
    document.addEventListener("pointercancel", this.#onPointerUp, true);
    window.addEventListener("resize", this.#schedule);
    window.addEventListener("scroll", this.#schedule, true);
    this.#disposers.push(
      () =>
        document.removeEventListener("pointerdown", this.#onPointerDown, true),
      () => document.removeEventListener("pointermove", this.#onPointerMove, true),
      () => document.removeEventListener("pointerup", this.#onPointerUp, true),
      () =>
        document.removeEventListener("pointercancel", this.#onPointerUp, true),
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
    this.#frame?.request();
  };

  #onPointerDown = (event: PointerEvent): void => {
    if (this.#root?.contains(event.target as Node)) return;
    this.#close();
    this.#pointerDown = true;
    if (this.#root) this.#root.hidden = true;
  };

  #clearReleasePoint = (): void => {
    if (this.#releaseTimer !== undefined) this.#editor.platform.clearTimeout(this.#releaseTimer);
    this.#releaseTimer = undefined;
    this.#releasePoint = undefined;
    if (this.#trigger) this.#trigger.style.pointerEvents = '';
  };

  #onPointerMove = (event: PointerEvent): void => {
    const point = this.#releasePoint;
    if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 4) this.#clearReleasePoint();
  };

  #onPointerUp = (event: PointerEvent): void => {
    this.#clearReleasePoint();
    if (this.#pointerDown && event.type === 'pointerup' && event.button === 0) {
      this.#releasePoint = { x: event.clientX, y: event.clientY };
      this.#releaseTimer = this.#editor.platform.setTimeout(this.#clearReleasePoint, 500);
    }
    this.#pointerDown = false;
    this.#schedule();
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
    if (this.#panel?.hidden === false) this.#actionsPanel.navigate(this.#panel, event, this.#presentation, this.key.key);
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
    // A trigger that appeared under a stationary pointer must not intercept the second click of the cell.
    const point = this.#releasePoint;
    if (this.#trigger) this.#trigger.style.pointerEvents =
      point && point.x >= x && point.x < x + width && point.y >= y && point.y < y + height ? 'none' : '';
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
    root.hidden = false;
    this.#positionPanel();
  }

  #open(focus = false): void {
    if (!this.#last || !this.#panel || !this.#trigger) return;
    const { label, commands, actions, formatting } = this.tableMenu(this.#editor, this.#last);
    delete this.#panel.dataset['format'];
    this.#actionsPanel.render(this.#panel, this.#i18n.text(label), [...actions, ...(formatting ? formatActions : [])], (action) => {
      if ('attribute' in action) {
        this.#openFormat(action.attribute);
        return;
      }
      const current = this.#editor.queries.run(ReadDocTableActionsQuery, undefined);
      const command = commands.find((entry) => entry.id === action.commandId);
      if (JSON.stringify(current) !== JSON.stringify(this.#last) ||
        !current?.actions.some((entry) => entry.commandId === action.commandId && entry.enabled) || !command) {
        this.#close();
        this.#schedule();
        return;
      }
      this.#close();
      this.#editor.commands.run(command, undefined);
      this.#focusEditor();
      this.#schedule();
    });
    this.#presentation.run(OpenOverlayCommand, this.key.key);
    this.#panel.hidden = false;
    this.#trigger.setAttribute("aria-expanded", "true");
    this.#positionPanel();
    if (focus) this.#actionsPanel.focusFirst?.(this.#panel);
  }

  #openFormat(attribute: DocTableCellFormatAttribute): void {
    const panel = this.#panel;
    const target = this.#last;
    if (!panel || !target) return;
    const document = panel.ownerDocument;
    const apply = (input: DocTableCellFormatInput) => {
      const current = this.#editor.queries.run(ReadDocTableActionsQuery, undefined);
      this.#close();
      if (JSON.stringify(current?.selection) === JSON.stringify(target.selection))
        this.#editor.commands.run(FormatDocTableCellsCommand, input);
      this.#focusEditor();
      this.#schedule();
    };
    panel.dataset['format'] = 'true';
    if (attribute === DocTableCellFormatAttribute.Fill) {
      panel.setAttribute('aria-label', 'Cell background color');
      panel.replaceChildren(this.#surfaces.createFillPalette((fill) => apply({ attribute, fill: fill as SheetCellFill | null })));
    } else if (attribute === DocTableCellFormatAttribute.Border) {
      panel.setAttribute('aria-label', 'Borders');
      panel.replaceChildren(this.#border.createPanel(document, (preset, stroke) => apply({ attribute, preset, stroke }),
        { showLabels: true, clearLabel: 'Clear borders' }));
    } else {
      const current = this.#editor.queries.run(ReadRenderedDocTableCellAlignmentQuery, target.selection.tablePath);
      const alignments = [
        { label: 'Top', value: SheetVerticalAlignment.Top, enabled: true },
        { label: 'Center', value: SheetVerticalAlignment.Center, enabled: true },
        { label: 'Bottom', value: SheetVerticalAlignment.Bottom, enabled: true },
      ];
      this.#actionsPanel.render(panel, 'Vertical alignment',
        alignments.map(item => ({ ...item, checked: item.value === current })),
        ({ value }) => apply({ attribute, alignment: value }));
    }
    this.#positionPanel();
    this.#actionsPanel.focusFirst?.(panel);
  }

  #positionPanel(): void {
    if (this.#panel?.hidden !== false || !this.#trigger) return;
    const anchor = this.#trigger.getBoundingClientRect();
    this.#actionsPanel.position(this.#panel, anchor, anchor.left, this.#panel.dataset['format'] === 'true');
  }

  #close(): void {
    if (this.#panel?.hidden === false) this.closeMenu(this.#presentation);
  }

  #focusEditor(): void {
    if (this.#editor.commands.has(FocusDocCommand))
      this.#editor.commands.run(FocusDocCommand, undefined);
  }

  /** Disposes listeners, pending animation work and menu DOM elements. */
  public destroyView(): void {
    this.assertRuntimeWriteAllowed();
    this.#clearReleasePoint();
    this.#frame?.dispose();
    this.#frame = undefined;
    this.#disposers.splice(0).reverse().forEach((dispose) => dispose());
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
