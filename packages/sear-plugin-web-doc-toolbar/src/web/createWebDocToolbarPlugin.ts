import { DocCommandBus, PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { PluginKey, PresentationPlugin, type PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';
import type { DocEditor } from '@searsuite/sear-assembly-setup';
import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { SearError } from '@searsuite/sear-foundation-error';
import { WebToolbarBindings, type WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
import { OverlayPlugin } from '@searsuite/sear-render';
import { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';
import { WebDocToolbar } from './WebDocToolbar';

interface ToolbarOwner {
  readonly picker: WebToolbarPanel;
  toolbar?: WebDocToolbar;
}

/**
 * Add plugin to each Doc's presentationPlugins before calling createToolbar.
 * Each editor owns one toolbar and picker. Recreating a toolbar destroys its previous mount.
 */
export function createWebDocToolbarPlugin(): {
  /** Include this constructor in each Doc's presentationPlugins before creating the editor. */
  readonly plugin: NonNullable<PresentationPluginOptions['presentationPlugins']>[number];
  /** Creates the toolbar for a registered Doc and destroys that Doc's previous toolbar. Enable tableBlockActions for the table size picker. */
  createToolbar(editor: Pick<DocEditor, 'commands' | 'observations'>, options?: { readonly tableBlockActions?: boolean }): WebDocToolbar;
} {
  const owners = new WeakMap<DocCommandBus, ToolbarOwner>();
  @Injectable()
  class WebDocToolbarPlugin extends PresentationPlugin {
    public static readonly symbol = Symbol.for('WebDocToolbarPlugin');
    readonly #bindings: WebToolbarBindings;
    readonly #commands: DocCommandBus;

    public constructor(
      @Inject(DocCommandBus.symbol) commands: DocCommandBus,
      @Inject(PresentationCommandBus.symbol) presentation: PresentationCommandBus,
      @Inject(OverlayPlugin.symbol) overlays: OverlayPlugin,
      @Inject(ShortcutPlugin.symbol) shortcuts: ShortcutPlugin,
      @Inject(FocusPlugin.symbol) focus: FocusPlugin,
    ) {
      super(new PluginKey('WebDocToolbarPlugin'));
      this.#bindings = new WebToolbarBindings(presentation, overlays, shortcuts, focus);
      this.#commands = commands;
    }

    protected onInitialize(): () => void {
      const owner: ToolbarOwner = { picker: this.#bindings.panel('doc.toolbar.tablePicker') };
      owners.set(this.#commands, owner);
      return () => {
        owners.delete(this.#commands);
        owner.toolbar?.destroy();
        this.#bindings.dispose();
      };
    }
  }
  return {
    plugin: WebDocToolbarPlugin,
    createToolbar(editor, options) {
      const owner = owners.get(editor.commands);
      if (!owner) throw new SearError('Install the Web Doc toolbar plugin in this editor before creating its toolbar.', {
        plugin: WebDocToolbarPlugin.name,
        operation: 'createToolbar',
      });
      owner.toolbar?.destroy();
      return owner.toolbar = new WebDocToolbar(editor, owner.picker, options);
    },
  };
}
