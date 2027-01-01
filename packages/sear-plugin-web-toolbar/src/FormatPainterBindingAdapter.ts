import type { Platform } from '@searsuite/sear-foundation-platform';
import type { SheetCommandBus, SheetQueryRegistry } from '@searsuite/sear-assembly-commands';
import type { ToolbarBindingsAdapter, ToolbarShortcut } from './ToolbarBindingsAdapter';
import type { ObservationRegistry } from '@searsuite/sear-foundation-subscription';

/** Reserve one shortcut per editor and release the button handlers on every unmount. */
export abstract class FormatPainterBindingAdapter<Button> {
  public abstract register<Target, Key, Context>(bindings: ToolbarBindingsAdapter<Target, Key, Context>): ToolbarShortcut;
  public abstract bind(shortcut: ToolbarShortcut, button: Button, surface: unknown, platform: Platform,
    commands: SheetCommandBus, queries: SheetQueryRegistry, observations: ObservationRegistry): () => void;
}
