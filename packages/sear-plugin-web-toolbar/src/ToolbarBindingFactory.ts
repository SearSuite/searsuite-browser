import type { Platform } from '@searsuite/sear-foundation-platform';
import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import type { OverlayPlugin } from '@searsuite/sear-render';
import type { ShortcutPlugin } from '@searsuite/sear-render-input';
import type { ToolbarPanelAdapter } from './ToolbarPanelAdapter';
import type { ToolbarDialogAdapter } from './ToolbarDialogAdapter';
import type { ToolbarHintAdapter } from './ToolbarHintAdapter';
import type { StatusNoticeAdapter } from './StatusNoticeAdapter';

type RegisterRelease = (release: () => void) => void;

/** Controls share one editor's registrations and release their contributions through that owner. */
export abstract class ToolbarBindingFactory<TTarget, TKey, TContext> {
  public abstract createPanel(key: string, commands: PresentationCommandBus, overlays: OverlayPlugin,
    shortcuts: ShortcutPlugin, own: RegisterRelease): ToolbarPanelAdapter<TTarget, TKey>;
  public abstract createDialog(panel: ToolbarPanelAdapter<TTarget, TKey>, shortcuts: ShortcutPlugin,
    buttonShortcuts: readonly string[]): ToolbarDialogAdapter<TTarget>;
  public abstract createHint(key: string, commands: PresentationCommandBus, overlays: OverlayPlugin,
    own: RegisterRelease): ToolbarHintAdapter;
  public abstract createNotice(platform: Platform, appearance: string): StatusNoticeAdapter<TContext>;
  public abstract bindNotice(hint: ToolbarHintAdapter, view: StatusNoticeAdapter<TContext>,
    own: RegisterRelease): StatusNoticeAdapter<TContext>;
}
