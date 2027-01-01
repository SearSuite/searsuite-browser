import { ToolbarSurfaceFactory } from '../ToolbarSurfaceFactory';
import type { Platform } from '@searsuite/sear-foundation-platform';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { OverlayPlugin } from '@searsuite/sear-render';
import type { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';
import type { ToolbarControlFactory } from '../ToolbarControlFactory';
import type { ToolbarBindingFactory } from '../ToolbarBindingFactory';
import { focusWebSheetSurface } from './focusWebSheetSurface';
import { lazyToolbarBindingFactory, WebToolbarBindings } from './WebToolbarBindings';
import { WebControlEventScope } from './WebControlEventScope';
import { WebSheetAccessibleGrid } from './WebSheetAccessibleGrid';
import { WebMenuOverlay } from './WebMenuOverlay';
import { createCellFillPalette } from './ReplicaToolbarPopovers';
import { WebCellBorderPanel } from './WebCellBorderPanel';

export interface WebToolbarHost {
  target: HTMLElement;
  button: HTMLButtonElement;
  key: KeyboardEvent;
  context: Document;
  surface: Element;
  eventSource: EventTarget;
  events: GlobalEventHandlersEventMap;
  root: Node;
}

export type WebToolbarSurfaces = ToolbarSurfaceFactory<WebToolbarHost>;
export type WebControlEvents = ReturnType<WebToolbarSurfaces['createEvents']>;

/** Default resource construction for a single Web editor. */
export class WebToolbarSurfaceFactory extends ToolbarSurfaceFactory<WebToolbarHost> {
  readonly #factory: () => ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>;

  public constructor(factory?: ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>) {
    super();
    this.#factory = lazyToolbarBindingFactory(factory);
  }

  public focusSheetSurface(surface: unknown): boolean { return focusWebSheetSurface(surface); }

  public createNotice(platform: Platform, appearance: string): ReturnType<WebToolbarSurfaces['createNotice']> {
    return this.#factory().createNotice(platform, appearance);
  }

  public createBindings(commands: PresentationCommandBus, overlays: OverlayPlugin, shortcuts: ShortcutPlugin,
    focus: FocusPlugin): ReturnType<WebToolbarSurfaces['createBindings']> {
    return new WebToolbarBindings(commands, overlays, shortcuts, focus, (p, style) => this.createNotice(p, style), this.#factory());
  }

  public createEvents(platform: Platform): WebControlEvents { return new WebControlEventScope(platform); }
  public createAccessibleGrid(id: string): ReturnType<WebToolbarSurfaces['createAccessibleGrid']> {
    return new WebSheetAccessibleGrid(id);
  }

  public createOverlay(key: string, platform: Platform, commands: PresentationCommandBus,
    overlays: OverlayPlugin): ReturnType<WebToolbarSurfaces['createOverlay']> {
    return new WebMenuOverlay(key, platform, commands, overlays);
  }

  public createFillPalette(apply: (color: string | null) => void): HTMLElement { return createCellFillPalette(apply); }
  public createBorderPanel(): ReturnType<WebToolbarSurfaces['createBorderPanel']> { return new WebCellBorderPanel(); }
}

/** Creates editor-local surface defaults for hosts that supply no overrides. */
export function createWebToolbarSurfaces(): WebToolbarSurfaces {
  return new WebToolbarSurfaceFactory();
}

/** Use the editor binding first, then its control defaults. Only create host resources on demand. */
export function resolveToolbarSurfaces(
  surfaces?: WebToolbarSurfaces,
  controls?: Pick<ToolbarControlFactory<WebToolbarHost>, 'defaultSurfaces'>,
  fallback: () => WebToolbarSurfaces = createWebToolbarSurfaces,
): WebToolbarSurfaces {
  return surfaces ?? controls?.defaultSurfaces ?? fallback();
}
