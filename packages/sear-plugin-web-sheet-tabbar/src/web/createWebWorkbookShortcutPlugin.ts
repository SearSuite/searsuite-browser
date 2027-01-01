import { Platform } from '@searsuite/sear-foundation-platform';
import { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { OverlayPlugin } from '@searsuite/sear-render';
import { Scroller } from '@searsuite/sear-render-scroll';
import { ToolbarControlFactory, ToolbarSurfaceFactory, resolveToolbarSurfaces, type WebToolbarControls, type WebToolbarSurfaces, type WebToolbarBindingPort } from '@searsuite/sear-plugin-web-toolbar';
import { PluginKey, PresentationPlugin, type PresentationPluginOptions } from '@searsuite/sear-assembly-plugin';
import { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';
import { Injectable, Inject } from '@searsuite/sear-foundation-di';

/** Bind the active editor's shortcut scopes for the lifetime of one workbook mount. */
export function createWebWorkbookShortcutPlugin(
  source: Platform | 'active-sheet',
  fallback: () => WebToolbarSurfaces,
  bind: (bindings: WebToolbarBindingPort, surface: unknown, surfaces: WebToolbarSurfaces, platform: Platform) => () => void,
): NonNullable<PresentationPluginOptions['presentationPlugins']>[number] {
  // A standalone bar already owns its platform selection. Do not resolve a second one.
  const injectPlatform: ParameterDecorator = source === 'active-sheet' ? Inject(Platform.symbol) : () => {};
  @Injectable()
  class WebWorkbookShortcutPlugin extends PresentationPlugin {
    public static readonly symbol = Symbol.for('WebWorkbookShortcutPlugin');
    readonly #bindings: WebToolbarBindingPort;
    readonly #surface: unknown;
    readonly #platform: Platform;
    readonly #surfaces: WebToolbarSurfaces;

    public constructor(
      @Inject(PresentationCommandBus.symbol) commands: PresentationCommandBus,
      @Inject(OverlayPlugin.symbol) overlays: OverlayPlugin,
      @Inject(ShortcutPlugin.symbol) shortcuts: ShortcutPlugin,
      @Inject(FocusPlugin.symbol) focus: FocusPlugin,
      @Inject(Scroller.ContainerSymbol, { optional: true }) surface?: unknown,
      @Inject(ToolbarSurfaceFactory.symbol, { optional: true }) surfaces?: WebToolbarSurfaces,
      @Inject(ToolbarControlFactory.symbol, { optional: true }) controls?: WebToolbarControls,
      @injectPlatform platform?: Platform,
    ) {
      super(new PluginKey('WebWorkbookShortcutPlugin'));
      this.#surfaces = resolveToolbarSurfaces(surfaces, controls, fallback);
      this.#bindings = this.#surfaces.createBindings(commands, overlays, shortcuts, focus);
      this.#surface = surface;
      this.#platform = source === 'active-sheet' ? platform! : source;
    }

    protected onInitialize(): () => void {
      try {
        return bind(this.#bindings, this.#surface, this.#surfaces, this.#platform);
      } catch (error) {
        this.#bindings.dispose();
        throw error;
      }
    }
  }
  return WebWorkbookShortcutPlugin;
}
