import type { SheetCommandBus } from '@searsuite/sear-assembly-commands';
import type { ObservationRegistry } from '@searsuite/sear-foundation-subscription';
import {
  AcceptFormulaSuggestionCommand,
  FormulaInputAssistObservation,
  type FormulaInputAssistState,
} from '@searsuite/sear-plugin-cell-editor';
import { SheetI18nStateObservation } from '@searsuite/sear-plugin-i18n';

/** Platform-independent binding between a formula assistance view and its editor. */
export abstract class FormulaAssistAdapter {
  public static readonly symbol = Symbol.for('FormulaAssistAdapter');
  readonly #commands: SheetCommandBus;
  #disposeObservation?: () => void;
  #disposeLocaleObservation?: () => void;
  #locale: string;
  #lastState: FormulaInputAssistState | null = null;

  protected constructor(commands: SheetCommandBus, defaultLocale: string) {
    this.#commands = commands;
    this.#locale = defaultLocale;
  }

  /** Start after platform view initialization. Subscription may deliver a synchronous snapshot. */
  protected bind(observations: ObservationRegistry): void {
    this.#disposeLocaleObservation = observations.has(SheetI18nStateObservation)
      ? observations.subscribe(SheetI18nStateObservation, ({ locale }) => {
          if (this.#locale === locale) return;
          this.#locale = locale;
          if (this.#lastState) this.render(this.#lastState, locale);
        })
      : () => undefined;
    this.#disposeObservation = observations.subscribe(FormulaInputAssistObservation, (state) => {
      this.#lastState = state;
      this.render(state, this.#locale);
    });
  }

  protected accept(name: string): void {
    this.#commands.run(AcceptFormulaSuggestionCommand, { name });
  }

  protected abstract render(state: FormulaInputAssistState, locale: string): void;
  protected abstract disposeView(): void;

  public destroy(): void {
    this.#disposeObservation?.();
    this.#disposeLocaleObservation?.();
    this.#lastState = null;
    this.disposeView();
  }
}
