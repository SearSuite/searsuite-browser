import {
  DocSelectionObservation, ReadDocBlockInteractionQuery, SelectDocSelectionGroupCommand,
  type DocBlockInteraction, type DocBlockAction,
} from '@searsuite/sear-assembly-doc';
import { DocSelectionPointType, DocSelectionType, DocSelectionUpdateMode, type DocBlockSelection } from '@searsuite/sear-domain-doc';
import {
  DocViewCapability, DocVirtualLayoutObservation, FocusDocCommand, ReadDocBlockBoundsQuery,
  ReadDocCommittedStateQuery, DocBlockGesturePhase, HandleDocBlockGestureCommand, ReadDocBlockGestureQuery, type DocBlockGesturePoint, type DocBlockBounds, type DocEditor,
} from '@searsuite/sear-assembly-setup';
import { docActionPanelStyles, isDocActionControlOf, navigateDocActionPanel, positionDocActionPanel, registerDocActionControl, renderDocActionPanel } from './DocActionMenuPanel';

const gripSize = 25;
const gripGap = 7;
const styles = `
.sear-doc-block-menu { position:fixed; z-index:1001; font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color:#263143; pointer-events:none; }
.sear-doc-block-menu[hidden], .sear-doc-block-menu [hidden], .sear-doc-block-drop-guide[hidden] { display:none; }
.sear-doc-block-grip { width:${gripSize}px; height:${gripSize}px; display:grid; place-items:center; padding:0; box-sizing:border-box; border:1px solid #e5e9f0; border-radius:5px; background:#f4f6f9; color:#7d8796; cursor:grab; pointer-events:auto; touch-action:none; }
.sear-doc-block-grip:hover, .sear-doc-block-grip[aria-expanded=true] { background:#e8effe; border-color:#c5d5fa; color:#3267fa; }
.sear-doc-block-grip:active { cursor:grabbing; }
.sear-doc-block-menu button { font:inherit; }
.sear-doc-block-drop-guide { position:fixed; height:2px; background:#3267fa; border-radius:1px; z-index:1002; pointer-events:none; }
${docActionPanelStyles}
`;

/** Web host for the node-registered block interactions. All editing goes through the Doc command bus. */
export class SearWebDocBlockMenu {
  readonly #editor: DocEditor;
  #view: Element | undefined;
  #root: HTMLElement | undefined;
  #grip: HTMLButtonElement | undefined;
  #panel: HTMLElement | undefined;
  #guide: HTMLElement | undefined;
  #style: HTMLStyleElement | undefined;
  #target: DocBlockInteraction | undefined;
  #selectedDocument: readonly unknown[] | undefined;
  #pointer: { x: number; y: number } | undefined;
  get #drag() {
    return this.#view && this.#editor.queries.has(ReadDocBlockGestureQuery)
      ? this.#editor.queries.run(ReadDocBlockGestureQuery, undefined) : null;
  }
  #frame: number | undefined;
  readonly #disposers: (() => void)[] = [];

  public constructor(editor: DocEditor) { this.#editor = editor; }

  /** Mounts one hover grip, menu and drag preview for the entire document. */
  public mount(): void {
    this.destroy();
    const { queries, commands, observations, services } = this.#editor;
    const view = services.get(DocViewCapability.Render)?.context.getRoot();
    if (!(view instanceof Element) || !queries.has(ReadDocBlockBoundsQuery) ||
      !queries.has(ReadDocBlockInteractionQuery) || !queries.has(ReadDocCommittedStateQuery) ||
      !commands.has(SelectDocSelectionGroupCommand) || !commands.has(HandleDocBlockGestureCommand)) return;
    this.#view = view;
    const document = view.ownerDocument;
    const root = document.createElement('div');
    root.className = 'sear-doc-block-menu';
    root.hidden = true;
    root.innerHTML = `<button type="button" class="sear-doc-block-grip" aria-label="Block actions" title="Click for block actions, drag to move" aria-haspopup="menu" aria-expanded="false">
      <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><g fill="currentColor"><circle cx="4.5" cy="3.5" r="1.3"/><circle cx="9.5" cy="3.5" r="1.3"/><circle cx="4.5" cy="8" r="1.3"/><circle cx="9.5" cy="8" r="1.3"/><circle cx="4.5" cy="12.5" r="1.3"/><circle cx="9.5" cy="12.5" r="1.3"/></g></svg>
    </button><div class="sear-doc-action-panel" role="menu" aria-label="Block actions" hidden></div>`;
    const guide = document.createElement('div');
    guide.className = 'sear-doc-block-drop-guide';
    guide.hidden = true;
    const style = document.createElement('style');
    style.textContent = styles;
    document.head.append(style);
    document.body.append(root, guide);
    this.#root = root;
    this.#grip = root.querySelector('button')!;
    this.#panel = root.querySelector<HTMLElement>('[role=menu]')!;
    this.#guide = guide;
    this.#style = style;
    this.#disposers.push(registerDocActionControl(root, view));

    const listen = (element: EventTarget, name: string, listener: EventListener, capture = false) => {
      element.addEventListener(name, listener, capture);
      this.#disposers.push(() => element.removeEventListener(name, listener, capture));
    };
    listen(view, 'pointermove', this.#onSurfaceMove as EventListener);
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
    listen(this.#grip, 'pointermove', this.#onGripMove as EventListener);
    listen(this.#grip, 'pointerup', this.#onGripUp as EventListener);
    listen(this.#grip, 'pointercancel', this.#cancel);
    listen(this.#grip, 'lostpointercapture', this.#cancel);
    listen(this.#grip, 'click', (event) => {
      if ((event as MouseEvent).detail === 0 && this.#selectTarget()) this.#open(true);
    });
    listen(root, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (this.#panel?.hidden && key.key === 'ArrowDown' && this.#selectTarget()) {
        key.preventDefault();
        key.stopPropagation();
        this.#open(true);
      } else if (this.#panel?.hidden === false) navigateDocActionPanel(this.#panel, key);
    });
    listen(document, 'pointerdown', (event) => {
      if (root.contains(event.target as Node)) return;
      this.#cancel();
      this.#close();
      if (isDocActionControlOf(event.target, view)) return;
      this.#pointer = undefined;
      this.#hide();
    }, true);
    listen(document.defaultView!, 'keydown', this.#onEscape as EventListener, true);
    listen(document.defaultView!, 'resize', this.#schedule);
    listen(document.defaultView!, 'scroll', this.#schedule, true);
    this.#disposers.push(observations.subscribe(DocVirtualLayoutObservation, this.#schedule));
    if (observations.has(DocSelectionObservation.id))
      this.#disposers.push(observations.subscribe(DocSelectionObservation, this.#schedule));
  }

  #onSurfaceMove = (event: PointerEvent): void => {
    if (event.buttons || this.#drag || this.#panel?.hidden === false) return;
    this.#pointer = { x: event.clientX, y: event.clientY };
    this.#schedule();
  };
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
    if ((!this.#pointer && this.#panel?.hidden !== false) || this.#drag || this.#frame !== undefined) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = undefined;
      this.#update();
    });
  };
  #bounds(): readonly DocBlockBounds[] { return this.#editor.queries.run(ReadDocBlockBoundsQuery, undefined); }

  #update(): void {
    if (!this.#view || !this.#root) return;
    const surface = this.#view.getBoundingClientRect();
    const bounds = this.#bounds();
    const open = this.#panel?.hidden === false;
    if (open && this.#selectedDocument !== this.#document()) {
      this.#close();
      this.#hide();
      return;
    }
    const block = open ? bounds.find((item) => item.index === this.#target?.index && item.id === this.#target.id)
      : bounds.find(({ rect }) => this.#pointer && this.#pointer.y >= surface.top + rect.y &&
        this.#pointer.y < surface.top + rect.y + rect.height);
    if (!block || block.rect.y + block.rect.height <= 0 || block.rect.y >= surface.height) {
      this.#close();
      this.#hide();
      return;
    }
    const target = this.#editor.queries.run(ReadDocBlockInteractionQuery, block.index);
    if (!target || target.id !== block.id || (open && !target.selected)) {
      this.#close();
      this.#hide();
      return;
    }
    this.#target = target;
    if (this.#grip) this.#grip.style.cursor = target.moveCommandId ? 'grab' : 'pointer';
    this.#root.style.left = Math.max(surface.left, surface.left + block.rect.x - gripSize - gripGap) + 'px';
    this.#root.style.top = Math.max(surface.top, surface.top + block.rect.y) + 'px';
    this.#root.hidden = false;
    if (open) this.#positionPanel();
  }

  #selectTarget(): boolean {
    const source = this.#target;
    if (!source) return false;
    const current = this.#editor.queries.run(ReadDocBlockInteractionQuery, source.index);
    if (!current || current.id !== source.id) return false;
    if (!current.selected) {
      const selection: DocBlockSelection = {
        id: 'block', groupId: 'block', type: DocSelectionType.Block, parentPath: [], from: source.index, to: source.index + 1,
      };
      this.#editor.commands.run(SelectDocSelectionGroupCommand, {
        selections: [selection],
        anchor: { type: DocSelectionPointType.Boundary, path: [], offset: selection.from },
        head: { type: DocSelectionPointType.Boundary, path: [], offset: selection.to },
        mode: DocSelectionUpdateMode.Replace,
      });
    }
    this.#target = this.#editor.queries.run(ReadDocBlockInteractionQuery, source.index) ?? undefined;
    if (!this.#target?.selected || this.#target.id !== source.id) return false;
    this.#selectedDocument = this.#document();
    return true;
  }

  #onGripDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.#close();
    if (!this.#selectTarget() || !this.#target || !this.#selectedDocument) return;
    this.#editor.commands.run(HandleDocBlockGestureCommand, {
      phase: DocBlockGesturePhase.Begin, index: this.#target.index, id: this.#target.id, pointer: this.#gesturePoint(event),
    });
    if (this.#drag) this.#grip?.setPointerCapture(event.pointerId);
  };
  #gesturePoint(event: PointerEvent): DocBlockGesturePoint {
    const surface = this.#view!.getBoundingClientRect();
    return { pointerId: event.pointerId, point: { x: event.clientX - surface.left, y: event.clientY - surface.top },
      width: surface.width, height: surface.height };
  }
  #onGripMove = (event: PointerEvent): void => {
    if (this.#drag?.pointerId !== event.pointerId || !this.#view || !this.#guide) return;
    this.#editor.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.Update, pointer: this.#gesturePoint(event) });
    const guide = this.#drag?.guide;
    this.#guide.hidden = !guide;
    if (!guide) return;
    const surface = this.#view.getBoundingClientRect();
    this.#guide.style.left = surface.left + guide.x + 'px';
    this.#guide.style.top = surface.top + guide.y + 'px';
    this.#guide.style.width = guide.width + 'px';
  };
  #onGripUp = (event: PointerEvent): void => {
    if (this.#drag?.pointerId !== event.pointerId) return;
    this.#onGripMove(event);
    const moved = this.#drag?.moved;
    this.#editor.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.End, pointer: this.#gesturePoint(event) });
    if (this.#guide) this.#guide.hidden = true;
    if (this.#grip?.hasPointerCapture(event.pointerId)) this.#grip.releasePointerCapture(event.pointerId);
    if (!moved) {
      this.#open(false);
      return;
    }
    this.#focusEditor();
    this.#pointer = undefined;
    this.#hide();
  };
  #cancel = (): void => {
    const drag = this.#drag;
    if (drag) this.#editor.commands.run(HandleDocBlockGestureCommand, { phase: DocBlockGesturePhase.Cancel });
    if (drag && this.#grip?.hasPointerCapture(drag.pointerId)) this.#grip.releasePointerCapture(drag.pointerId);
    if (this.#guide) this.#guide.hidden = true;
  };
  #onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.#drag && this.#panel?.hidden !== false) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.#cancel();
    this.#close();
    this.#focusEditor();
  };

  #open(focus: boolean): void {
    const target = this.#target;
    if (!this.#panel || !this.#grip || !target?.selected) return;
    const commands = this.#editor.commands.getRegisteredCommands();
    const actions = target.actions.filter((action) => commands.some((command) => command.id === action.commandId));
    renderDocActionPanel(this.#panel, 'Block actions', actions, (action) => this.#execute(target, action));
    this.#panel.hidden = false;
    this.#grip.setAttribute('aria-expanded', 'true');
    this.#positionPanel();
    if (focus) this.#panel.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }
  #execute(target: DocBlockInteraction, action: DocBlockAction): void {
    const current = this.#editor.queries.run(ReadDocBlockInteractionQuery, target.index);
    const command = this.#editor.commands.getRegisteredCommands().find((item) => item.id === action.commandId);
    const unchanged = this.#document() === this.#selectedDocument;
    this.#close();
    if (unchanged && command && current?.selected && current.id === target.id &&
      current.actions.some((item) => item.commandId === action.commandId && item.enabled)) {
      this.#editor.commands.run(command, undefined);
    }
    this.#focusEditor();
    this.#pointer = undefined;
    this.#hide();
  }
  #document(): readonly unknown[] {
    return this.#editor.queries.run(ReadDocCommittedStateQuery, undefined).document;
  }
  #positionPanel(): void {
    if (!this.#panel || !this.#grip) return;
    const rect = this.#grip.getBoundingClientRect();
    positionDocActionPanel(this.#panel, rect, rect.right + gripGap);
  }
  #close(): void {
    if (this.#panel) this.#panel.hidden = true;
    this.#grip?.setAttribute('aria-expanded', 'false');
    this.#selectedDocument = undefined;
  }
  #hide(): void {
    if (this.#root) this.#root.hidden = true;
    this.#target = undefined;
    this.#selectedDocument = undefined;
  }
  #focusEditor(): void {
    if (this.#editor.commands.has(FocusDocCommand)) this.#editor.commands.run(FocusDocCommand, undefined);
  }

  /** Removes all native listeners and abandons any uncommitted pointer gesture. */
  public destroy(): void {
    this.#cancel();
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    for (const dispose of this.#disposers.splice(0).reverse()) dispose();
    this.#root?.remove();
    this.#guide?.remove();
    this.#style?.remove();
    this.#root = this.#panel = this.#grip = this.#guide = this.#style = this.#view = undefined;
    this.#target = this.#pointer = undefined;
  }
}
