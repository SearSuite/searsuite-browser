import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { CancelOverlayCommand, placeOverlay } from '@searsuite/sear-render';
/** Shared panel presentation for contextual Doc menus. */
export const docActionPanelStyles = `.sear-doc-action-panel { position: fixed; width: 190px; box-sizing: border-box; border: 1px solid #e2e7ef; border-radius: 10px; background: #fff; box-shadow: 0 8px 28px #23304426, 0 2px 6px #2330440d; padding: 5px; pointer-events: auto; }
.sear-doc-action-title { padding: 6px 9px 5px; color: #697587; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.sear-doc-action-panel label { display: flex; align-items: center; gap: 12px; padding: 8px 10px; }
.sear-doc-action-panel select { border: none; background: transparent; color: #315dd8; font: inherit; }
.sear-doc-action-panel button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: #263143; border-radius: 5px; padding: 8px 10px; }
.sear-doc-action-panel button:hover:not(:disabled), .sear-doc-action-panel button:focus-visible { background: #edf3ff; color: #315dd8; outline: none; }
.sear-doc-action-panel button[data-destructive="true"] { color: #bd3037; border-top: 1px solid #e2e7ef; border-radius: 0 0 5px 5px; }
.sear-doc-action-panel button[data-destructive="true"]:hover:not(:disabled) { color: #a82027; background: #fff0f0; }
.sear-doc-action-panel button[data-destructive="true"] + button { border-top: 1px solid #e2e7ef; }
.sear-doc-action-panel button:disabled { color: #a1a9b5; cursor: default; }`;

interface DocMenuAction {
  readonly label: string;
  readonly enabled: boolean;
  readonly destructive?: boolean;
}

/** Builds accessible action buttons from the owning feature's detached descriptors. */
export function renderDocActionPanel<Action extends DocMenuAction>(
  panel: HTMLElement, label: string, actions: readonly Action[], run: (action: Action) => void,
): void {
  const document = panel.ownerDocument;
  const title = document.createElement('div');
  title.className = 'sear-doc-action-title';
  title.textContent = label;
  panel.setAttribute('aria-label', label);
  panel.replaceChildren(title);
  for (const action of actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.textContent = action.label;
    button.disabled = !action.enabled;
    if (action.destructive) button.dataset['destructive'] = 'true';
    button.addEventListener('click', () => run(action));
    panel.append(button);
  }
}

/** Route unhandled Escape from a portal to its own overlay and navigate enabled actions locally. */
export function navigateDocActionPanel(
  panel: HTMLElement, event: KeyboardEvent, commands: PresentationCommandBus, owner: string,
): void {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.target instanceof HTMLSelectElement) return;
  if (event.key === 'Escape') {
    if (commands.run(CancelOverlayCommand, owner).result) {
      event.preventDefault();
      event.stopPropagation();
    }
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  if (!buttons.length) return;
  event.preventDefault();
  event.stopPropagation();
  const current = buttons.indexOf(panel.ownerDocument.activeElement as HTMLButtonElement);
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
    : current + (event.key === 'ArrowDown' ? 1 : -1);
  buttons[index < 0 ? buttons.length - 1 : index % buttons.length].focus();
}

/** Anchors the menu within the native viewport, using the available side of its trigger. */
export function positionDocActionPanel(panel: HTMLElement, trigger: DOMRect, left = trigger.left, preferRight = false): void {
  const view = panel.ownerDocument.defaultView!;
  const { x, y } = placeOverlay(
    { x: left, y: trigger.top, width: trigger.width, height: trigger.height },
    panel.getBoundingClientRect(),
    { width: view.innerWidth, height: view.innerHeight },
    { preferRight },
  );
  panel.style.left = String(x) + 'px';
  panel.style.top = String(y) + 'px';
}

const controlSurfaces = new WeakMap<Element, Element>();

/** Associates a native contextual control with its owning document surface. */
export function registerDocActionControl(control: Element, surface: Element): () => void {
  controlSurfaces.set(control, surface);
  return () => { controlSurfaces.delete(control); };
}

/** Allows sibling contextual controls on the same editor to retain their shared hover context. */
export function isDocActionControlOf(target: EventTarget | null, surface: Element): boolean {
  let element = target instanceof Element ? target : null;
  while (element) {
    if (controlSurfaces.get(element) === surface) return true;
    element = element.parentElement;
  }
  return false;
}
