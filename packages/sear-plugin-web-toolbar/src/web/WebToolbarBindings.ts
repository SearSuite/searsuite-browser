import type { ToolbarBindingFactory } from '../ToolbarBindingFactory';
import { createToolbarBindingFactory } from './WebToolbarBindingFactory';
import { ToolbarBindingsAdapter, type ToolbarShortcut } from '../ToolbarBindingsAdapter';
import type { ToolbarPanelAdapter } from '../ToolbarPanelAdapter';
import type { ToolbarDialogAdapter } from '../ToolbarDialogAdapter';
import type { ToolbarHintAdapter } from '../ToolbarHintAdapter';
import type { StatusNoticeAdapter } from '../StatusNoticeAdapter';
import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { OverlayPlugin } from '@searsuite/sear-render';
import { EditorShortcutScope, type FocusPlugin, type ShortcutEvent, type ShortcutPlugin } from '@searsuite/sear-render-input';
import type { Platform } from '@searsuite/sear-foundation-platform';

type ShortcutHandler = (event: ShortcutEvent) => boolean;

export type WebToolbarShortcut = ToolbarShortcut;
export type WebToolbarPanel = ToolbarPanelAdapter<HTMLElement, KeyboardEvent>;
export type WebToolbarHint = ToolbarHintAdapter;
export type WebToolbarDialog = ToolbarDialogAdapter<HTMLElement>;
export type WebToolbarBindingPort = ToolbarBindingsAdapter<HTMLElement, KeyboardEvent, Document>;

// A host may override every control or use shortcuts alone. Only materialize defaults on demand.
export function lazyToolbarBindingFactory(factory?: ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>) {
  return () => factory ??= createToolbarBindingFactory();
}

/** Registers features during DI assembly. DOM controls may mount and unmount after registration closes. */
export class WebToolbarBindings extends ToolbarBindingsAdapter<HTMLElement, KeyboardEvent, Document> {
  readonly #commands: PresentationCommandBus;
  readonly #overlays: OverlayPlugin;
  readonly #shortcuts: ShortcutPlugin;
  readonly #focus: FocusPlugin;
  readonly #releases: Array<() => void> = [];

  readonly #factory: () => ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>;
  readonly #createNotice: (platform: Platform, appearance: string) => StatusNoticeAdapter<Document>;
  readonly #own = (release: () => void) => this.#releases.push(release);

  /** Connects one toolbar's registrations to the command, overlay, shortcut and focus services of the same editor. */
  public constructor(commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin, focus: FocusPlugin,
    createNotice?: (platform: Platform, appearance: string) => StatusNoticeAdapter<Document>,
    factory?: ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>) {
    super();
    this.#factory = lazyToolbarBindingFactory(factory);
    this.#createNotice = createNotice ?? ((p, style) => this.#factory().createNotice(p, style));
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

  public panel(key: string): WebToolbarPanel {
    return this.#factory().createPanel(key, this.#commands, this.#overlays, this.#shortcuts, this.#own);
  }

  public dialog(key: string, buttonShortcuts: readonly string[] = []): WebToolbarDialog {
    return this.#factory().createDialog(this.panel(key), this.#shortcuts, buttonShortcuts);
  }

  public hint(key: string): WebToolbarHint {
    return this.#factory().createHint(key, this.#commands, this.#overlays, this.#own);
  }

  /** A passive status message belongs only to its editor, even in a shared document. */
  public notice(key: string, platform: Platform, className: string): StatusNoticeAdapter<Document> {
    return this.#factory().bindNotice(this.hint(key), this.#createNotice(platform, className), this.#own);
  }

  /** Releases all contributions once, when the owning toolbar leaves its DI scope. */
  public dispose(): void {
    for (const release of this.#releases.splice(0).reverse()) release();
  }
}
