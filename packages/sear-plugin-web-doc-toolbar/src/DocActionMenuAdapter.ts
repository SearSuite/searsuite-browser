import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { DocView, type DocViewRuntime, type DocViewRuntimeContext } from '@searsuite/sear-assembly-setup';
import { CloseOverlayCommand } from '@searsuite/sear-render';

/** Context menus may close their own overlay without dismissing sibling controls. */
export abstract class DocActionMenuAdapter extends DocView {
  public abstract override start(context: DocViewRuntimeContext): void;
  public abstract override destroyView(): void;

  protected availableActions<Action extends { readonly commandId: string }>(
    runtime: DocViewRuntime, actions: readonly Action[],
  ) {
    const commands = runtime.commands.getRegisteredCommands();
    return { commands, actions: actions.filter(action => commands.some(entry => entry.id === action.commandId)) };
  }

  protected closeMenu(commands: PresentationCommandBus): void {
    commands.run(CloseOverlayCommand, { key: this.key.key });
  }
}
