import { PointerPlugin } from '@searsuite/sear-render-cursor';
import { RenderInvalidationPlugin, type RenderInvalidation } from '@searsuite/sear-render-scroll';
import { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { CloseOverlayCommand, I18nPlugin, OpenOverlayCommand, OverlayPlugin } from '@searsuite/sear-render';
import { EditorShortcutScope, ShortcutPlugin } from '@searsuite/sear-render-input';
import { updateTextBlockChoice } from './DocTextBlockChoice';
import {
  ReadDocTextBlockTypeQuery, SetDocTextBlockTypeCommand,
  DocSelectionObservation, ReadDocBlockInteractionQuery, SelectDocSelectionGroupCommand,
  type DocBlockInteraction, type DocBlockAction,
} from '@searsuite/sear-assembly-doc';
import { DocSelectionPointType, DocSelectionType, DocSelectionUpdateMode, type DocBlockSelection } from '@searsuite/sear-domain-doc';
import {
  DocView, DocVirtualLayoutObservation, FocusDocCommand, ReadDocBlockBoundsQuery, ReadDocBlockDragSourceQuery,
  ReadDocCommittedStateQuery, DocBlockGesturePhase, HandleDocBlockGestureCommand, ReadDocBlockGestureQuery, type DocBlockGesturePoint, type DocBlockBounds, type DocViewRuntime, type DocViewRuntimeContext,
} from '@searsuite/sear-assembly-setup';
import { PluginKey } from '@searsuite/sear-assembly-plugin';
import { Injectable } from '@searsuite/sear-foundation-di';
import { docIcons } from './DocToolbarIcons';
import { docActionPanelStyles, isDocActionControlOf, navigateDocActionPanel, positionDocActionPanel, registerDocActionControl, renderDocActionPanel } from './DocActionMenuPanel';

const gripSize = 25;
const gripGap = 7;
const laneBadgeWidth = 41;
const styles = `
.sear-doc-block-menu { position:fixed; z-index:1001; font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color:#263143; pointer-events:none; }
.sear-doc-block-menu[hidden], .sear-doc-block-menu [hidden] { display:none; }
.sear-doc-block-grip { width:${gripSize}px; height:${gripSize}px; display:grid; place-items:center; padding:0; box-sizing:border-box; border:1px solid #e5e9f0; border-radius:5px; background:#f4f6f9; color:#7d8796; cursor:grab; pointer-events:auto; touch-action:none; }
.sear-doc-block-grip:hover, .sear-doc-block-grip[aria-expanded=true] { background:#e8effe; border-color:#c5d5fa; color:#3267fa; }
.sear-doc-block-grip:active { cursor:grabbing; }
.sear-doc-block-menu[data-drag-level]::after {
  content:attr(data-drag-level); position:absolute; left:0; top:50%; transform:translateY(-50%);
  white-space:nowrap; font:600 10.5px/21px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  width:${laneBadgeWidth}px; text-align:center; padding:1px 0; color:#fff; background:#425474;
  border-radius:6px; pointer-events:none;
}
.sear-doc-block-menu button { font:inherit; }
${docActionPanelStyles}
`;

/** Optional Web grip for block-owned commands, with a pointer bridge to the optional sorting view. */
@Injectable()
export class WebDocBlockHandlePlugin extends DocView {
  /** DI token for the document's block handle and action menu. */
  public static readonly symbol = Symbol.for('WebDocBlockHandlePlugin');
  #runtime!: DocViewRuntime;
  #presentation!: PresentationCommandBus;
  #i18n!: I18nPlugin;
  #sorting = false;
  #view: Element | undefined;
  #root: HTMLElement | undefined;
  #grip: HTMLButtonElement | undefined;
  // Keep the grab point relative to the block when a drag starts or its preview moves.
  #gripOffsetY = 0;
  #panel: HTMLElement | undefined;
  #style: HTMLStyleElement | undefined;
  #target: DocBlockInteraction | undefined;
  #selectedDocument: readonly unknown[] | undefined;
  #pointer: { x: number; y: number } | undefined;
  get #drag() {
    return this.#view && this.#sorting
      ? this.#runtime.queries.run(ReadDocBlockGestureQuery, undefined) : null;
  }
  #frame: RenderInvalidation | undefined;
  readonly #disposers: (() => void)[] = [];

  /** Create the handle plugin before its editor supplies the host surface. */
  public constructor() { super(new PluginKey('WebDocBlockHandle')); }

  /** Mounts the grip and its contextual panel for this editor's DOM surface. */
  public start({ container, runtime }: DocViewRuntimeContext): void {
    this.#runtime = runtime;
    const { queries, commands, observations, render } = runtime;
    const view = render.context.getRoot();
    if (typeof Element === 'undefined' || !(view instanceof Element) || !queries.has(ReadDocBlockInteractionQuery) ||
      !commands.has(SelectDocSelectionGroupCommand)) return;
    this.#sorting = commands.has(HandleDocBlockGestureCommand) && queries.has(ReadDocBlockDragSourceQuery) &&
      queries.has(ReadDocBlockGestureQuery);
    this.#presentation = container.resolve(PresentationCommandBus.symbol);
    this.#i18n = container.resolve(I18nPlugin.symbol);
    this.#disposers.push(
      this.#i18n.register({ key: this.key.key, priority: 0, messages: {
        en: { 'doc.block.actions': 'Block actions', 'doc.block.convert': 'Turn into' },
        zh: { 'doc.block.actions': '块操作', 'doc.block.convert': '转换为' },
      } }),
      container.resolve<OverlayPlugin>(OverlayPlugin.symbol).register({
        key: this.key.key, priority: 100,
        onClose: () => {
          if (this.#panel) this.#panel.hidden = true;
          this.#grip?.setAttribute('aria-expanded', 'false');
          this.#selectedDocument = undefined;
        },
        restoreFocus: () => this.#focusEditor(),
      }),
      container.resolve<ShortcutPlugin>(ShortcutPlugin.symbol).register({
        key: this.key.key, priority: 200, scope: EditorShortcutScope,
        handle: ({ key }) => {
          if (key !== 'Escape' || !this.#drag) return false;
          this.#cancel();
          this.#focusEditor();
          return true;
        },
      }),
    );
    this.#frame = container.resolve<RenderInvalidationPlugin>(RenderInvalidationPlugin.symbol).register({
      key: this.key.key, priority: -10, render: () => this.#update(),
    });
    this.#view = view;
    const document = view.ownerDocument;
    const root = document.createElement('div');
    root.className = 'sear-doc-block-menu';
    root.hidden = true;
    root.innerHTML = `<button type="button" class="sear-doc-block-grip" aria-haspopup="menu" aria-expanded="false">
      ${docIcons.blockHandle}
    </button><div class="sear-doc-action-panel" role="menu" hidden></div>`;
    const style = document.createElement('style');
    style.textContent = styles;
    document.head.append(style);
    document.body.append(root);
    this.#root = root;
    this.#grip = root.querySelector('button')!;
    this.#grip.setAttribute('aria-label', this.#i18n.text('doc.block.actions'));
    this.#panel = root.querySelector<HTMLElement>('[role=menu]')!;
    this.#style = style;
    this.#disposers.push(registerDocActionControl(root, view));

    const listen = (element: EventTarget, name: string, listener: EventListener, capture = false) => {
      element.addEventListener(name, listener, capture);
      this.#disposers.push(() => element.removeEventListener(name, listener, capture));
    };
    this.#disposers.push(container.resolve<PointerPlugin>(PointerPlugin.symbol).registerInput({
      key: this.key.key,
      priority: 30,
      kind: 'move',
      handle: ({ position, buttons }) => {
        if (buttons || this.#drag || this.#panel?.hidden === false) return;
        this.#pointer = position;
        this.#schedule();
      },
    }));
    listen(document, 'pointermove', (event) => {
      if (!this.#pointer || this.#drag || this.#panel?.hidden === false) return;
      if (event.target instanceof Node && view.contains(event.target) || isDocActionControlOf(event.target, view)) return;
      this.#pointer = undefined;
      this.#hide();
    }, true);
    listen(view, 'pointerleave', this.#onLeave as EventListener);
    listen(root, 'pointerleave', this.#onLeave as EventListener);
    listen(root, 'mousedown', (event) => { event.preventDefault(); event.stopPropagation(); });
    listen(this.#grip, 'pointerdown', this.#onGripDown as EventListener);
    if (this.#sorting) {
      listen(this.#grip, 'pointermove', this.#onGripMove as EventListener);
      listen(this.#grip, 'pointerup', this.#onGripUp as EventListener);
      listen(this.#grip, 'pointercancel', this.#cancel);
      listen(this.#grip, 'lostpointercapture', this.#cancel);
    }
    listen(this.#grip, 'click', (event) => {
      const keyboard = (event as MouseEvent).detail === 0;
      if ((keyboard || !this.#canSort()) && this.#selectTarget()) this.#open(keyboard);
    });
    listen(root, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (this.#panel?.hidden && key.key === 'ArrowDown' && this.#selectTarget()) {
        key.preventDefault();
        key.stopPropagation();
        this.#open(true);
      } else if (this.#panel?.hidden === false) navigateDocActionPanel(this.#panel, key, this.#presentation, this.key.key);
    });
    listen(document, 'pointerdown', (event) => {
      if (root.contains(event.target as Node)) return;
      this.#cancel();
      this.#close();
      if (isDocActionControlOf(event.target, view)) return;
      this.#pointer = undefined;
      this.#hide();
    }, true);
    listen(document.defaultView!, 'resize', this.#schedule);
    listen(document.defaultView!, 'scroll', this.#schedule, true);
    this.#disposers.push(observations.subscribe(DocVirtualLayoutObservation, this.#schedule));
    if (observations.has(DocSelectionObservation.id))
      this.#disposers.push(observations.subscribe(DocSelectionObservation, this.#schedule));
  }

  #onLeave = (event: PointerEvent): void => {
    const next = event.relatedTarget;
    if (next instanceof Node && (this.#view?.contains(next) || this.#root?.contains(next))) return;
    if (this.#view && isDocActionControlOf(next, this.#view)) return;
    if (!this.#drag && this.#panel?.hidden !== false) {
      this.#pointer = undefined;
      this.#hide();
    }
  };
  #schedule = (): void => {
    if ((!this.#pointer && this.#panel?.hidden !== false) || this.#drag) return;
    this.#frame?.request();
  };
  #bounds(): readonly DocBlockBounds[] { return this.#runtime.queries.run(ReadDocBlockBoundsQuery, undefined); }

  #update(): void {
    if (!this.#view || !this.#root) return;
    const surface = this.#view.getBoundingClientRect();
    const bounds = this.#bounds().flatMap((block) => block.children?.length ? [...block.children].reverse() : [block]);
    const open = this.#panel?.hidden === false;
    if (open && this.#selectedDocument !== this.#document()) {
      this.#close();
      this.#hide();
      return;
    }
    const block = open ? bounds.find((item) => item.index === this.#target?.index && item.id === this.#target.id)
      : bounds.find(({ rect }) => this.#pointer && this.#pointer.y >= rect.y &&
        this.#pointer.y < rect.y + rect.height);
    if (!block || block.rect.y + block.rect.height <= 0 || block.rect.y >= surface.height) {
      this.#close();
      this.#hide();
      return;
    }
    const target = this.#runtime.queries.run(ReadDocBlockInteractionQuery, block.path ?? block.index);
    if (!target || target.id !== block.id || (open && !target.selected)) {
      this.#close();
      this.#hide();
      return;
    }
    this.#target = target;
    if (this.#grip) {
      const sortable = this.#canSort();
      this.#grip.style.cursor = sortable ? 'grab' : 'pointer';
      this.#grip.title = sortable ? 'Click for block actions, drag to move' : 'Block actions';
    }
    this.#gripOffsetY = block.firstLineCenterY === undefined ? 0 : block.firstLineCenterY - block.rect.y - gripSize / 2;
    this.#positionGrip(surface, block.rect);
    this.#root.hidden = false;
    if (open) this.#positionPanel();
  }

  #positionGrip(surface: DOMRectReadOnly, point: { readonly x: number; readonly y: number }): void {
    const root = this.#root!;
    const width = root.hasAttribute('data-drag-level') ? laneBadgeWidth : gripSize;
    root.style.left = (surface.left + Math.max(0, point.x - width - gripGap)) + 'px';
    root.style.top = (surface.top + Math.max(0, point.y + this.#gripOffsetY)) + 'px';
  }

  #selectTarget(): boolean {
    const source = this.#target;
    if (!source) return false;
    const current = this.#runtime.queries.run(ReadDocBlockInteractionQuery, source.path ?? source.index);
    if (!current || current.id !== source.id) return false;
    if (!current.selected) {
      const selection: DocBlockSelection = {
        id: 'block', groupId: 'block', type: DocSelectionType.Block, parentPath: source.path?.slice(0, -1) ?? [],
        from: source.path?.at(-1) ?? source.index, to: (source.path?.at(-1) ?? source.index) + 1,
      };
      this.#runtime.commands.run(SelectDocSelectionGroupCommand, {
        selections: [selection],
        anchor: { type: DocSelectionPointType.Boundary, path: selection.parentPath, offset: selection.from },
        head: { type: DocSelectionPointType.Boundary, path: selection.parentPath, offset: selection.to },
        mode: DocSelectionUpdateMode.Replace,
      });
    }
    this.#target = this.#runtime.queries.run(ReadDocBlockInteractionQuery, source.path ?? source.index) ?? undefined;
    if (!this.#target?.selected || this.#target.id !== source.id) return false;
    this.#selectedDocument = this.#document();
    return true;
  }

  #canSort(): boolean { return this.#sorting && !!this.#target?.moveCommandId; }

  #onGripDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.#close();
    const target = this.#target;
    if (!target || !this.#canSort() ||
      ((target.path || !this.#runtime.queries.run(ReadDocBlockDragSourceQuery, target.index)) && !this.#selectTarget())) return;
    this.#runtime.commands.run(HandleDocBlockGestureCommand, {
      phase: DocBlockGesturePhase.Begin, index: target.index, id: target.id, ...(target.path ? { path: target.path } : {}), pointer: this.#gesturePoint(event),
      reducedMotion: this.#view?.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false,
    });
    if (this.#drag) {
      // The grip suppresses native focus. The editor that accepted the drag owns Escape.
      this.#focusEditor();
      this.#grip?.setPointerCapture(event.pointerId);
    }
  };
  #gesturePoint(event: PointerEvent): DocBlockGesturePoint {
    const surface = this.#view!.getBoundingClientRect();
    return { pointerId: event.pointerId, point: { x: event.clientX - surface.left, y: event.clientY - surface.top },
      width: surface.width, height: surface.height };
  }
  #onGripMove = (event: PointerEvent): void => {
    if (this.#drag?.pointerId !== event.pointerId || !this.#view || !this.#root) return;
    this.#runtime.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.Update, pointer: this.#gesturePoint(event) });
    const surface = this.#view.getBoundingClientRect();
    const drag = this.#drag;
    if (drag?.moved && drag.dropLevel !== undefined)
      this.#root.dataset['dragLevel'] = drag.dropLevel ? 'Level ' + drag.dropLevel : 'Body';
    const point = drag?.previewOrigin ?? this.#bounds().find(({ id }) => id === this.#target?.id)?.rect;
    if (point) this.#positionGrip(surface, point);
  };
  #onGripUp = (event: PointerEvent): void => {
    if (this.#drag?.pointerId !== event.pointerId) return;
    this.#onGripMove(event);
    const moved = this.#drag?.moved;
    this.#runtime.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.End, pointer: this.#gesturePoint(event) });
    if (this.#grip?.hasPointerCapture(event.pointerId)) this.#grip.releasePointerCapture(event.pointerId);
    if (!moved) {
      if (this.#selectTarget()) this.#open(false);
      return;
    }
    this.#focusEditor();
    this.#pointer = undefined;
    this.#hide();
  };
  #cancel = (): void => {
    const drag = this.#drag;
    if (drag) this.#runtime.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.Cancel });
    this.#root?.removeAttribute('data-drag-level');
    if (drag && this.#grip?.hasPointerCapture(drag.pointerId)) this.#grip.releasePointerCapture(drag.pointerId);
    if (drag) this.#schedule();
  };
  #open(focus: boolean): void {
    const target = this.#target;
    if (!this.#panel || !this.#grip || !target?.selected) return;
    const commands = this.#runtime.commands.getRegisteredCommands();
    const actions = target.actions.filter((action) => commands.some((command) => command.id === action.commandId));
    renderDocActionPanel(this.#panel, this.#i18n.text('doc.block.actions'), actions, (action) => this.#execute(target, action));
    const { queries, commands: bus } = this.#runtime;
    if (bus.has(SetDocTextBlockTypeCommand) && queries.has(ReadDocTextBlockTypeQuery)) {
      const state = queries.run(ReadDocTextBlockTypeQuery, undefined);
      if (!target.path && state.enabled && state.choices.length > 1) {
        const label = this.#panel.ownerDocument.createElement('label');
        label.textContent = this.#i18n.text('doc.block.convert');
        const select = label.ownerDocument.createElement('select');
        select.setAttribute('aria-label', this.#i18n.text('doc.block.convert'));
        updateTextBlockChoice(select, state);
        select.addEventListener('change', () => {
          const current = queries.run(ReadDocBlockInteractionQuery, target.path ?? target.index);
          const unchanged = this.#document() === this.#selectedDocument;
          this.#close();
          if (unchanged && current?.selected && current.id === target.id)
            bus.run(SetDocTextBlockTypeCommand, { id: select.value });
          this.#focusEditor();
          this.#pointer = undefined;
          this.#hide();
        });
        label.append(select);
        this.#panel.querySelector('button')?.before(label);
      }
    }
    this.#presentation.run(OpenOverlayCommand, this.key.key);
    this.#panel.hidden = false;
    this.#grip.setAttribute('aria-expanded', 'true');
    this.#positionPanel();
    if (focus) this.#panel.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }
  #execute(target: DocBlockInteraction, action: DocBlockAction): void {
    const current = this.#runtime.queries.run(ReadDocBlockInteractionQuery, target.path ?? target.index);
    const command = this.#runtime.commands.getRegisteredCommands().find((item) => item.id === action.commandId);
    const unchanged = this.#document() === this.#selectedDocument;
    this.#close();
    if (unchanged && command && current?.selected && current.id === target.id &&
      current.actions.some((item) => item.commandId === action.commandId && item.enabled)) {
      this.#runtime.commands.run(command, undefined);
    }
    this.#focusEditor();
    this.#pointer = undefined;
    this.#hide();
  }
  #document(): readonly unknown[] {
    return this.#runtime.queries.run(ReadDocCommittedStateQuery, undefined).document;
  }
  #positionPanel(): void {
    if (!this.#panel || !this.#grip) return;
    const rect = this.#grip.getBoundingClientRect();
    positionDocActionPanel(this.#panel, rect, rect.right + gripGap);
  }
  #close(): void {
    if (this.#panel?.hidden === false) this.#presentation.run(CloseOverlayCommand, { key: this.key.key });
  }
  #hide(): void {
    this.#root?.removeAttribute('data-drag-level');
    if (this.#root) this.#root.hidden = true;
    this.#target = undefined;
    this.#selectedDocument = undefined;
  }
  #focusEditor(): void {
    if (this.#runtime.commands.has(FocusDocCommand)) this.#runtime.commands.run(FocusDocCommand, undefined);
  }

  /** Removes all native listeners and abandons any uncommitted pointer gesture. */
  public destroyView(): void {
    this.assertRuntimeWriteAllowed();
    this.#frame?.dispose();
    this.#frame = undefined;
    for (const dispose of this.#disposers.splice(0).reverse()) dispose();
    this.#root?.remove();
    this.#style?.remove();
    this.#root = this.#panel = this.#grip = this.#style = this.#view = undefined;
    this.#target = this.#pointer = undefined;
  }
}
