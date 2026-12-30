import { WebStatusNotice } from './WebStatusNotice';
import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { CloseOverlayCommand, OpenOverlayCommand, type OverlayPlugin } from '@searsuite/sear-render';
import { EditorShortcutScope, type FocusPlugin, type ShortcutEvent, type ShortcutPlugin } from '@searsuite/sear-render-input';
import type { Platform } from '@searsuite/sear-foundation-platform';

type ShortcutHandler = (event: ShortcutEvent) => boolean;

/** Connects a mounted control to its feature's editor-local shortcut registration. */
export type WebToolbarShortcut = (handle: ShortcutHandler) => () => void;

/** A transient native control in the shared presentation stack. */
export interface WebToolbarPanel {
  /** True while this panel is the editor's top interactive overlay. */
  readonly active: boolean;
  /** Forwards an unhandled Escape key to this panel's shortcut stack outside IME composition. */
  handleEscape(event: KeyboardEvent): void;
  /** Opens the panel with cleanup and focus restoration callbacks. Pass a root to limit focus ownership to its descendants. */
  open(remove: () => void, restoreFocus: () => void, focusWithin?: HTMLElement): void;
  /** Removes the panel and optionally restores focus if it was the active overlay. */
  close(restoreFocus?: boolean): void;
}

/** Informational content that follows overlay teardown without taking focus or claiming Escape. */
export interface WebToolbarHint {
  /** Registers the visible hint's cleanup callback without taking keyboard focus. Repeated calls while visible are ignored. */
  show(remove: () => void): void;
  /** Removes the hint from the editor's overlay stack and runs its cleanup once. */
  close(): void;
}

/** Native dialog registered at assembly time and mounted only while its feature is open. */
export interface WebToolbarDialog {
  /** Attaches keyboard dismissal to a dialog root. A non-modal dialog yields input when focus moves outside it. */
  mount(root: HTMLElement, cancel: () => void, options?: { nonModal?: boolean; restoreFocus?: () => void }): void;
  /** Detaches the current dialog without invoking its cancellation callback. Focus restoration is opt-in. */
  close(restoreFocus?: boolean): void;
}

/** Registers features during DI assembly. DOM controls may mount and unmount after registration closes. */
export class WebToolbarBindings {
  readonly #commands: PresentationCommandBus;
  readonly #overlays: OverlayPlugin;
  readonly #shortcuts: ShortcutPlugin;
  readonly #focus: FocusPlugin;
  readonly #releases: Array<() => void> = [];

  /** Connects one toolbar's registrations to the command, overlay, shortcut and focus services of the same editor. */
  public constructor(commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin, focus: FocusPlugin) {
    this.#focus = focus;
    this.#commands = commands;
    this.#overlays = overlays;
    this.#shortcuts = shortcuts;
  }

  /** A focused overlay accepts only the native keys explicitly forwarded by that feature. */
  public shortcut(key: string, priority: number, duringEdit = false): WebToolbarShortcut {
    let current: ShortcutHandler | undefined;
    this.#releases.push(this.#shortcuts.register({
      key,
      priority,
      ...(duringEdit ? { scope: EditorShortcutScope } : {}),
      when: () => !!current,
      handle: (event) => {
        if (event.release || !current) return false;
        if (event.fallback) {
          if (this.#overlays.active !== key || !this.#overlays.ownsFocus) return false;
        } else if (this.#overlays.ownsFocus) return false;
        return current(event);
      },
    }));
    return (handler) => {
      current = handler;
      return () => { if (current === handler) current = undefined; };
    };
  }

  /** Routes text from the editor input to a selected non-text control. */
  public textScope(key: string, priority: number) {
    let owner: { active: () => boolean; focus: () => void } | undefined;
    this.#releases.push(this.#focus.register({
      key, priority, when: () => owner?.active() ?? false,
      text: {
        onBeforeInput: () => { owner?.focus(); return true; },
        onTextInput: () => owner?.focus(),
      },
    }));
    return (active: () => boolean, focus: () => void) => {
      const binding = { active, focus };
      owner = binding;
      return () => { if (owner === binding) owner = undefined; };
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

  /** Route cancellation and opted-in button shortcuts from the top dialog, preserving form input and IME. */
  public dialog(key: string, buttonShortcuts: readonly string[] = []): WebToolbarDialog {
    const panel = this.panel(key);
    const shortcuts = this.#shortcuts;
    let dismiss: (() => void) | undefined;
    return {
      mount(root, cancel, options) {
        this.close();
        const onKey = (event: KeyboardEvent) => {
          // A modeless inspector leaves Escape to its selector. In a modal dialog
          // an unconsumed Escape from the initially focused selector cancels the dialog.
          if (options?.nonModal && event.target instanceof HTMLSelectElement) return;
          if (event.key === 'Escape') return panel.handleEscape(event);
          if (!panel.active || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
            !buttonShortcuts.includes(event.key) || !(event.target instanceof HTMLButtonElement) ||
            root.ownerDocument.activeElement !== event.target) return;
          const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
          if (!shortcuts.dispatch({ key, code, ctrlKey, metaKey, altKey, shiftKey, repeat, fallback: true })) return;
          event.preventDefault();
          event.stopPropagation();
        };
        root.addEventListener('keydown', onKey);
        dismiss = cancel;
        panel.open(() => {
          root.removeEventListener('keydown', onKey);
          const onDismiss = dismiss;
          dismiss = undefined;
          onDismiss?.();
        }, options?.restoreFocus ?? (() => {}), options?.nonModal ? root : undefined);
      },
      close(restoreFocus = false) {
        dismiss = undefined;
        panel.close(restoreFocus);
      },
    };
  }

  /** Keeps in-place hints out of the modal and keyboard focus stacks. */
  public hint(key: string): WebToolbarHint {
    let remove: (() => void) | undefined;
    this.#releases.push(this.#overlays.register({
      key, priority: 0, passive: true,
      onClose: () => {
        const dispose = remove;
        remove = undefined;
        dispose?.();
      },
    }));
    return {
      show: (cleanup) => {
        if (remove) return;
        this.#commands.run(OpenOverlayCommand, key);
        remove = cleanup;
      },
      close: () => {
        if (remove) this.#commands.run(CloseOverlayCommand, { key });
      },
    };
  }

  /** A passive status message belongs only to its editor, even in a shared document. */
  public notice(key: string, platform: Platform, className: string) {
    const notice = new WebStatusNotice(platform, className);
    const hint = this.hint(key);
    return {
      close: hint.close,
      show: (document: Document, text: string) => {
        hint.show(() => notice.close());
        notice.show(document, text, hint.close);
      },
    };
  }

  /** Releases all contributions once, when the owning toolbar leaves its DI scope. */
  public dispose(): void {
    for (const release of this.#releases.splice(0).reverse()) release();
  }
}
