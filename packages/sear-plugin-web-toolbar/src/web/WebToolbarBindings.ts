import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { CloseOverlayCommand, OpenOverlayCommand, type OverlayPlugin } from '@searsuite/sear-render';
import { EditorShortcutScope, type ShortcutEvent, type ShortcutPlugin } from '@searsuite/sear-render-input';

type ShortcutHandler = (event: ShortcutEvent) => boolean;

/** Connects a mounted control to its feature's editor-local shortcut registration. */
export type WebToolbarShortcut = (handle: ShortcutHandler) => () => void;

/** A transient native control in the shared presentation stack. */
export interface WebToolbarPanel {
  readonly active: boolean;
  handleEscape(event: KeyboardEvent): void;
  open(remove: () => void, restoreFocus: () => void, focusWithin?: HTMLElement): void;
  close(restoreFocus?: boolean): void;
}

/** Registers features during DI assembly. DOM controls may mount and unmount after registration closes. */
export class WebToolbarBindings {
  readonly #commands: PresentationCommandBus;
  readonly #overlays: OverlayPlugin;
  readonly #shortcuts: ShortcutPlugin;
  readonly #releases: Array<() => void> = [];

  public constructor(commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin) {
    this.#commands = commands;
    this.#overlays = overlays;
    this.#shortcuts = shortcuts;
  }

  /** Unmounted controls and native form events never consume a shortcut. */
  public shortcut(key: string, priority: number, duringEdit = false): WebToolbarShortcut {
    let current: ShortcutHandler | undefined;
    this.#releases.push(this.#shortcuts.register({
      key,
      priority,
      ...(duringEdit ? { scope: EditorShortcutScope } : {}),
      when: () => !!current && !this.#overlays.ownsFocus,
      handle: (event) => !event.release && !event.fallback && (current?.(event) ?? false),
    }));
    return (handler) => {
      current = handler;
      return () => { if (current === handler) current = undefined; };
    };
  }

  /** Each feature owns a single panel and supplies its current DOM cleanup and focus target on open. */
  public panel(key: string): WebToolbarPanel {
    const commands = this.#commands;
    const overlays = this.#overlays;
    const shortcuts = this.#shortcuts;
    let remove: (() => void) | undefined;
    let focus: (() => void) | undefined;
    let focusWithin: HTMLElement | undefined;
    this.#releases.push(overlays.register({
      key,
      priority: 100,
      ownsFocus: () => !focusWithin || focusWithin.contains(focusWithin.ownerDocument.activeElement),
      onClose: () => {
        const release = remove;
        remove = undefined;
        focusWithin = undefined;
        release?.();
      },
      restoreFocus: () => {
        const restore = focus;
        focus = undefined;
        restore?.();
      },
    }));
    return {
      get active() { return overlays.active === key; },
      // Native menu buttons keep their own keys in the capture phase. Route unhandled
      // Escape here so it cannot reach another editor's document-level listeners.
      handleEscape(event) {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing ||
            event.keyCode === 229 || overlays.active !== key) return;
        if (!shortcuts.dispatch({ key: event.key, fallback: true })) return;
        event.preventDefault();
        event.stopPropagation();
      },
      open(cleanup, restoreFocus, nonModalRoot) {
        this.close();
        commands.run(OpenOverlayCommand, key);
        remove = cleanup;
        focus = restoreFocus;
        focusWithin = nonModalRoot;
      },
      close(restoreFocus = false) {
        if (remove) commands.run(CloseOverlayCommand, { key, restoreFocus });
        focus = undefined;
      },
    };
  }

  /** Releases all contributions once, when the owning toolbar leaves its DI scope. */
  public dispose(): void {
    for (const release of this.#releases.splice(0).reverse()) release();
  }
}
