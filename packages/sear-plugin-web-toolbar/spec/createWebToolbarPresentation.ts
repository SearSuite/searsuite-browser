import { WebToolbarBindings } from '../src/web/WebToolbarBindings';
import { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { WebKeyboardRouter, WebPlatform } from '@searsuite/sear-browser-adapters';
import { I18nPlugin, OverlayPlugin } from '@searsuite/sear-render';
import { FocusPlugin, ShortcutPlugin } from '@searsuite/sear-render-input';

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

/** Mount the same shared shortcut, overlay and language services as a Sheet presentation. */
export function createWebToolbarPresentation(focus = new FocusPlugin()) {
  const commands = new PresentationCommandBus(new WebPlatform());
  const shortcuts = new ShortcutPlugin(focus, new WebKeyboardRouter(document));
  const overlays = new OverlayPlugin(commands, focus, shortcuts);
  const i18n = new I18nPlugin();
  cleanups.push(() => commands.destroy());
  for (const plugin of [focus, shortcuts, i18n, overlays]) {
    cleanups.push(() => plugin.dispose());
    plugin.initialize(undefined);
  }
  return [commands, overlays, i18n, shortcuts] as const;
}

/** Creates the toolbar's registration lifetime separately from the mounted controls. */
export function createWebToolbarBindings(focus?: FocusPlugin): WebToolbarBindings {
  const [commands, overlays, , shortcuts] = createWebToolbarPresentation(focus);
  const bindings = new WebToolbarBindings(commands, overlays, shortcuts);
  cleanups.push(() => bindings.dispose());
  return bindings;
}
