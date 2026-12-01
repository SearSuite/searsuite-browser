import { DocInlineStyleObservation, type DocEditor, type DocInlineStyleState } from '@searsuite/sear-assembly-setup';
import {
  RedoDocCommand, SetDocBoldCommand, SetDocFontFamilyCommand, SetDocFontSizeCommand,
  SetDocItalicCommand, SetDocLineSpacingCommand, SetDocParagraphSpacingAfterCommand, SetDocStrikethroughCommand,
  SetDocTextColorCommand, SetDocUnderlineCommand, ToggleDocBoldCommand, ToggleDocItalicCommand,
  ToggleDocStrikethroughCommand, ToggleDocUnderlineCommand, UndoDocCommand,
} from '@searsuite/sear-assembly-doc';
import { SearToolbar } from '@searsuite/sear-plugin-web-toolbar';
import { docToolbarMarkup, docToolbarStyles } from './layout';

type Host = Pick<DocEditor, 'commands' | 'observations'> & Partial<Pick<DocEditor, 'focus'>>;

const toggles = [
  ['bold', 'bold', ToggleDocBoldCommand, SetDocBoldCommand],
  ['italic', 'italic', ToggleDocItalicCommand, SetDocItalicCommand],
  ['underline', 'underline', ToggleDocUnderlineCommand, SetDocUnderlineCommand],
  ['strike', 'strikethrough', ToggleDocStrikethroughCommand, SetDocStrikethroughCommand],
] as const;

/** Browser controls for commands installed in a standalone document editor. */
export class SearWebDocToolbar extends SearToolbar {
  public static readonly symbol = Symbol.for('SearWebDocToolbar');
  readonly #editor: Host;
  #root: HTMLElement | null = null;
  #style: HTMLStyleElement | null = null;
  #unsubscribe: (() => void) | undefined;
  readonly #observers: ((state: DocInlineStyleState) => void)[] = [];

  public constructor(editor: Host) {
    super();
    this.#editor = editor;
  }

  public mount(target: unknown): void {
    this.destroy();
    const template = document.createElement('template');
    template.innerHTML = docToolbarMarkup;
    const root = template.content.firstElementChild as HTMLElement;
    const { commands } = this.#editor;

    function control<T extends HTMLElement>(id: string, available: boolean): T | undefined {
      const element = root.querySelector<T>(`[data-testid="doc-${id}"]`)!;
      if (available) return element;
      (element.closest('label') ?? element).remove();
      return undefined;
    }
    const action = (id: string, available: boolean, run: () => void) => {
      control<HTMLButtonElement>(id, available)?.addEventListener('click', () => {
        run();
        this.#editor.focus?.();
      });
    };
    const choice = (id: string, available: boolean, run: (value: string) => void, key?: string) => {
      const select = control<HTMLSelectElement>(id, available);
      if (!select) return;
      if (key) this.#observeChoice(select, key);
      else select.selectedIndex = -1;
      select.addEventListener('change', () => {
        run(select.value);
        if (!key) select.selectedIndex = -1;
        this.#editor.focus?.();
      });
    };

    action('undo', commands.has(UndoDocCommand), () => commands.run(UndoDocCommand, undefined));
    action('redo', commands.has(RedoDocCommand), () => commands.run(RedoDocCommand, undefined));
    choice('font-family', commands.has(SetDocFontFamilyCommand),
      value => commands.run(SetDocFontFamilyCommand, { fontFamily: value || null }), 'fontFamily');
    choice('font-size', commands.has(SetDocFontSizeCommand),
      value => commands.run(SetDocFontSizeCommand, { fontSize: value ? Number(value) : null }), 'fontSize');
    for (const [id, key, toggle, set] of toggles) {
      const button = control<HTMLButtonElement>(id, commands.has(toggle) || commands.has(set));
      if (!button) continue;
      button.addEventListener('click', () => {
        if (commands.has(toggle)) commands.run(toggle, undefined);
        else {
          const enabled = button.getAttribute('aria-pressed') !== 'true';
          switch (key) {
            case 'bold': commands.run(SetDocBoldCommand, { bold: enabled }); break;
            case 'italic': commands.run(SetDocItalicCommand, { italic: enabled }); break;
            case 'underline': commands.run(SetDocUnderlineCommand, { underline: enabled }); break;
            case 'strikethrough': commands.run(SetDocStrikethroughCommand, { strikethrough: enabled }); break;
          }
        }
        this.#editor.focus?.();
      });
      this.#observers.push(state => {
        button.disabled = !state[key]?.enabled;
        button.setAttribute('aria-pressed', String(state[key]?.active ?? false));
      });
    }
    choice('font-color', commands.has(SetDocTextColorCommand),
      value => commands.run(SetDocTextColorCommand, { color: value || null }), 'color');
    choice('line-spacing', commands.has(SetDocLineSpacingCommand),
      value => commands.run(SetDocLineSpacingCommand, { lineSpacing: value ? { mode: 'multiple', value: Number(value) } : null }));
    choice('spacing-after', commands.has(SetDocParagraphSpacingAfterCommand),
      value => commands.run(SetDocParagraphSpacingAfterCommand, { spacingAfter: value ? Number(value) : null }));
    root.querySelectorAll('[role="group"]:empty').forEach(group => group.remove());
    this.#root = root;
    this.#style = document.createElement('style');
    this.#style.dataset['searDocToolbar'] = '';
    this.#style.textContent = docToolbarStyles;
    document.head.append(this.#style);
    (target as HTMLElement).append(root);
    if (this.#observers.length && this.#editor.observations.has(DocInlineStyleObservation.id)) {
      this.#unsubscribe = this.#editor.observations.subscribe(DocInlineStyleObservation, state => {
        for (const update of this.#observers) update(state);
      });
    }
  }

  #observeChoice(select: HTMLSelectElement, key: string): void {
    let extra: HTMLOptionElement | undefined;
    this.#observers.push(state => {
      const status = state[key];
      select.disabled = !status?.enabled;
      const value = String(status?.value ?? '');
      extra?.remove();
      extra = undefined;
      if (value && !Array.from(select.options).some(option => option.value === value)) {
        extra = new Option(value, value);
        select.add(extra);
      }
      select.value = value;
      if (key === 'color') select.parentElement!.style.color = value;
    });
  }

  public destroy(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#observers.length = 0;
    this.#root?.remove();
    this.#style?.remove();
    this.#root = this.#style = null;
  }
}
