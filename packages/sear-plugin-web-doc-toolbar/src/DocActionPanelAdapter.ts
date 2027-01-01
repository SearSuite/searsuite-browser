import type { PresentationCommandBus } from '@searsuite/sear-assembly-commands';

export interface DocMenuAction {
  readonly label: string;
  readonly enabled: boolean;
  readonly destructive?: boolean;
  /** Set only for mutually exclusive choices. */
  readonly checked?: boolean;
}

/** Accessible actions and ownership shared by contextual table and block menus. */
export abstract class DocActionPanelAdapter<Panel, Key, Rect, Surface, Target> {
  public static readonly symbol = Symbol.for('DocActionPanelAdapter');
  public abstract render<Action extends DocMenuAction>(panel: Panel, label: string, actions: readonly Action[],
    run: (action: Action) => void, leadingControl?: Panel): void;
  /** Transfer keyboard focus after a menu or nested control becomes visible. */
  public focusFirst?(panel: Panel): void;
  public abstract navigate(panel: Panel, event: Key, commands: PresentationCommandBus, owner: string): void;
  public abstract position(panel: Panel, trigger: Rect, left?: number, preferRight?: boolean): void;
  public abstract register(control: Surface, surface: Surface): () => void;
  public abstract owns(target: Target | null, surface: Surface): boolean;
}
