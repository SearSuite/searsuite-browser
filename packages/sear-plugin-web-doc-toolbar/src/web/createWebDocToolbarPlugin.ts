import { DocCommandBus, PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { PluginKey, PresentationPlugin, type PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';
import type { DocEditor } from '@searsuite/sear-assembly-setup';
import { Inject, Injectable } from '@searsuite/sear-foundation-di';
import { SearError } from '@searsuite/sear-foundation-error';
import type { CreateDocTableSizePicker } from '../DocTableSizePickerAdapter';
import type { DocToolbarAdapter } from '../DocToolbarAdapter';
import { ToolbarControlFactory, ToolbarSurfaceFactory, resolveToolbarSurfaces, type WebToolbarControls, type WebToolbarSurfaces, type WebToolbarBindingPort, type WebToolbarPanel } from '@searsuite/sear-plugin-web-toolbar';
import { OverlayPlugin } from '@searsuite/sear-render';
import { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';
import { WebDocToolbar } from './WebDocToolbar';

type CreateToolbar = (editor: Pick<DocEditor, 'commands' | 'observations'>, picker: WebToolbarPanel,
  options?: { readonly tableBlockActions?: boolean }) => DocToolbarAdapter;

interface ToolbarOwner {
  readonly picker: WebToolbarPanel;
  toolbar?: DocToolbarAdapter;
}

/**
 * Add plugin to each Doc's presentationPlugins before calling createToolbar.
 * Pass a toolbar factory or override only the panel and size picker.
 * Each editor owns one toolbar and picker. Recreating a toolbar destroys its previous mount.
 */
export function createWebDocToolbarPlugin(
  controls: CreateToolbar | {
    readonly createPanel?: (bindings: WebToolbarBindingPort, key: string) => WebToolbarPanel;
    readonly createPicker?: CreateDocTableSizePicker<HTMLButtonElement, HTMLElement, KeyboardEvent>;
  } = {},
): {
  /** Include this constructor in each Doc's presentationPlugins before creating the editor. */
  readonly plugin: NonNullable<PresentationPluginOptions['presentationPlugins']>[number];
  /** Creates the toolbar for a registered Doc and destroys that Doc's previous toolbar. Enable tableBlockActions for the table size picker. */
  createToolbar(editor: Pick<DocEditor, 'commands' | 'observations'>, options?: { readonly tableBlockActions?: boolean }): DocToolbarAdapter;
} {
  // Providers may own state. Retain their receiver when crossing editor and toolbar lifetimes.
  const provider = typeof controls === 'function' ? undefined : controls;
  const create: CreateToolbar = typeof controls === 'function' ? controls :
    (editor, picker, options) => new WebDocToolbar(editor, picker, options, controls.createPicker?.bind(controls));
  const owners = new WeakMap<DocCommandBus, ToolbarOwner>();
  @Injectable()
  class WebDocToolbarPlugin extends PresentationPlugin {
    public static readonly symbol = Symbol.for('WebDocToolbarPlugin');
    readonly #bindings: WebToolbarBindingPort;
    readonly #commands: DocCommandBus;

    public constructor(
      @Inject(DocCommandBus.symbol) commands: DocCommandBus,
      @Inject(PresentationCommandBus.symbol) presentation: PresentationCommandBus,
      @Inject(OverlayPlugin.symbol) overlays: OverlayPlugin,
      @Inject(ShortcutPlugin.symbol) shortcuts: ShortcutPlugin,
      @Inject(FocusPlugin.symbol) focus: FocusPlugin,
      @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
      @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls,
    ) {
      super(new PluginKey('WebDocToolbarPlugin'));
      this.#bindings = resolveToolbarSurfaces(surfaces, controls).createBindings(presentation, overlays, shortcuts, focus);
      this.#commands = commands;
    }

    protected onInitialize(): () => void {
      const key = 'doc.toolbar.tablePicker';
      let picker: WebToolbarPanel;
      try {
        picker = provider?.createPanel ? provider.createPanel(this.#bindings, key) : this.#bindings.panel(key);
      } catch (error) {
        this.#bindings.dispose();
        throw error;
      }
      const owner: ToolbarOwner = { picker };
      owners.set(this.#commands, owner);
      return () => {
        owners.delete(this.#commands);
        try { owner.toolbar?.destroy(); }
        finally { this.#bindings.dispose(); }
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
      const previous = owner.toolbar;
      delete owner.toolbar;
      previous?.destroy();
      return owner.toolbar = create(editor, owner.picker, options);
    },
  };
}
