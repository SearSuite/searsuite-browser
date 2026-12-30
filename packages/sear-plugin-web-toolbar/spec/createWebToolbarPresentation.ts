import { WebToolbarBindings } from '../src/web/WebToolbarBindings';
import { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { WebKeyboardRouter, WebPlatform } from '@searsuite/sear-browser-adapters';
import { ActionPlugin, I18nPlugin, OverlayPlugin, type SheetPointerPosition } from '@searsuite/sear-render';
import { PointerPlugin } from '@searsuite/sear-render-cursor';
import { ClipboardPlugin, FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

/** Mount the same shared shortcut, overlay and language services as a Sheet presentation. */
export function createWebToolbarPresentation(focus = new FocusPlugin(), surface?: Element) {
  const commands = new PresentationCommandBus(new WebPlatform());
  const shortcuts = new ShortcutPlugin(focus, new WebKeyboardRouter(document, undefined, surface));
  const overlays = new OverlayPlugin(commands, focus, shortcuts);
  const i18n = new I18nPlugin();
  const clipboard = new ClipboardPlugin(focus, shortcuts);
  const actions = new ActionPlugin(commands);
  const pointer = new PointerPlugin<SheetPointerPosition>(commands, new WebPlatform());
  cleanups.push(() => commands.destroy());
  for (const plugin of [focus, shortcuts, i18n, overlays, clipboard, actions, pointer]) {
    cleanups.push(() => plugin.dispose());
    plugin.initialize(undefined);
  }
  return [commands, overlays, i18n, shortcuts, clipboard, actions, pointer, focus] as const;
}

/** Creates the toolbar's registration lifetime separately from the mounted controls. */
export function createWebToolbarBindings(focus = new FocusPlugin(), surface?: Element): WebToolbarBindings {
  const [commands, overlays, , shortcuts] = createWebToolbarPresentation(focus, surface);
  const bindings = new WebToolbarBindings(commands, overlays, shortcuts, focus);
  cleanups.push(() => bindings.dispose());
  return bindings;
}
