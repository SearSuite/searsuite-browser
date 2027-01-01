import { DocActionPanelAdapter, type DocMenuAction } from '../DocActionPanelAdapter';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { CancelOverlayCommand, placeOverlay } from '@searsuite/sear-render';

/** Builds accessible action buttons from the owning feature's detached descriptors. */
export function renderDocActionPanel<Action extends DocMenuAction>(
  panel: HTMLElement, label: string, actions: readonly Action[], run: (action: Action) => void,
  leadingControl?: HTMLElement,
): void {
  const document = panel.ownerDocument;
  const title = document.createElement('div');
  title.className = 'sear-doc-action-title';
  title.textContent = label;
  panel.setAttribute('aria-label', label);
  panel.replaceChildren(title);
  if (leadingControl) panel.append(leadingControl);
  for (const action of actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', action.checked === undefined ? 'menuitem' : 'menuitemradio');
    if (action.checked !== undefined) button.setAttribute('aria-checked', String(action.checked));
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

export class WebDocActionPanel extends DocActionPanelAdapter<HTMLElement, KeyboardEvent, DOMRect, Element, EventTarget> {
  public render<Action extends DocMenuAction>(
    panel: HTMLElement, label: string, actions: readonly Action[], run: (action: Action) => void,
    leadingControl?: HTMLElement,
  ): void {
    renderDocActionPanel(panel, label, actions, run, leadingControl);
  }

  public focusFirst(panel: HTMLElement): void {
    panel.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }

  public navigate(...args: Parameters<typeof navigateDocActionPanel>): void { navigateDocActionPanel(...args); }

  public position(...args: Parameters<typeof positionDocActionPanel>): void { positionDocActionPanel(...args); }

  public register(control: Element, surface: Element): () => void { return registerDocActionControl(control, surface); }

  public owns(target: EventTarget | null, surface: Element): boolean { return isDocActionControlOf(target, surface); }
}
