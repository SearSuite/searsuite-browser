import { SheetHyperlinkDialogAdapter, type SheetHyperlinkDraft, type SheetHyperlinkKind } from '../SheetHyperlinkDialogAdapter';

/** Browser entry for creating a formula-backed hyperlink in the selected cell. */
export class WebSheetHyperlinkDialog extends SheetHyperlinkDialogAdapter {
  #dialog: HTMLDialogElement | null = null;

  public override open(label: string, onApply: (draft: SheetHyperlinkDraft) => string | null, onClose: () => void, target?: string): void {
    this.destroy();
    const dialog = document.createElement('dialog');
    dialog.className = 'sear-hyperlink-dialog';
    dialog.setAttribute('aria-label', 'Hyperlink');
    dialog.innerHTML = `
      <form method="dialog">
        <h2>Hyperlink</h2>
        <div class="sear-hyperlink-dialog__tabs" role="tablist" aria-label="Link type">
          <button type="button" role="tab" aria-selected="true" data-kind="web">Web page</button>
          <button type="button" role="tab" aria-selected="false" data-kind="workbook">Place in this document</button>
          <button type="button" role="tab" aria-selected="false" data-kind="email">Email</button>
        </div>
        <label>Display text<textarea name="label" rows="1" autocomplete="off"></textarea></label>
        <section data-panel="web"><label>URL<input name="web" type="url" placeholder="https://example.com" autocomplete="off"></label></section>
        <section data-panel="workbook" hidden>
          <label>Sheet<input name="sheet" type="text" placeholder="Current sheet" autocomplete="off"></label>
          <label>Cell<input name="cell" type="text" value="A1" autocomplete="off"></label>
        </section>
        <section data-panel="email" hidden>
          <label>Email address<input name="email" type="email" autocomplete="off"></label>
          <label>Subject<input name="subject" type="text" autocomplete="off"></label>
        </section>
        <p class="sear-hyperlink-dialog__error" role="alert" hidden></p>
        <footer><button type="button" data-action="cancel">Cancel</button><button type="submit">OK</button></footer>
      </form>`;
    document.body.appendChild(dialog);
    this.#dialog = dialog;
    const title = dialog.querySelector<HTMLTextAreaElement>('textarea[name="label"]')!;
    const field = (name: string) => dialog.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    const feedback = dialog.querySelector<HTMLElement>('.sear-hyperlink-dialog__error')!;
    title.value = label;
    let kind: SheetHyperlinkKind = 'web';
    if (target?.startsWith('#')) {
      kind = 'workbook';
      const separator = target.lastIndexOf('!');
      field('sheet').value = separator > 0 ? target.slice(1, separator) : '';
      field('cell').value = target.slice(Math.max(1, separator + 1));
    } else if (target?.startsWith('mailto:')) {
      kind = 'email';
      const [address, query] = target.slice(7).split('?');
      field('email').value = address;
      field('subject').value = new URLSearchParams(query).get('subject') ?? '';
    } else if (target) field('web').value = target;
    const activate = (next: SheetHyperlinkKind) => {
      kind = next;
      feedback.hidden = true;
      dialog.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(tab =>
        tab.setAttribute('aria-selected', String(tab.dataset['kind'] === kind)));
      dialog.querySelectorAll<HTMLElement>('[data-panel]').forEach(panel => {
        panel.hidden = panel.dataset['panel'] !== kind;
        panel.querySelectorAll('input').forEach(input => { input.disabled = panel.hidden; });
      });
      dialog.querySelector<HTMLInputElement>(`[data-panel="${kind}"] input`)?.focus();
    };
    dialog.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(button =>
      button.addEventListener('click', () => activate(button.dataset['kind'] as SheetHyperlinkKind)));
    dialog.querySelector<HTMLButtonElement>('[data-action="cancel"]')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { this.destroy(); onClose(); });
    dialog.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = (name: string) => field(name).value.trim();
      let target = '';
      if (kind === 'web') target = value('web');
      else if (kind === 'workbook') target = `#${value('sheet') ? `${value('sheet')}!` : ''}${value('cell').toUpperCase()}`;
      else target = `mailto:${value('email')}${value('subject') ? `?subject=${encodeURIComponent(value('subject'))}` : ''}`;
      const error = onApply({ kind, label: title.value, target });
      feedback.hidden = !error;
      feedback.textContent = error;
      if (!error) dialog.close();
    });
    dialog.showModal();
    activate(kind);
  }

  public override destroy(): void {
    this.#dialog?.remove();
    this.#dialog = null;
  }
}
