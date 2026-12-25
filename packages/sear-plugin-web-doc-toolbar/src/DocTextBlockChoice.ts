import { type DocTextBlockTypeState } from '@searsuite/sear-assembly-doc';

/** Both surfaces display only the semantic presets installed by the document owner. */
export function updateTextBlockChoice(select: HTMLSelectElement, state: DocTextBlockTypeState): void {
  const choices = state.mixed ? [{ id: '', label: 'Mixed' }, ...state.choices] : state.choices;
  if (select.options.length !== choices.length || choices.some(({ id, label }, index) =>
    select.options[index].value !== id || select.options[index].text !== label)) {
    select.replaceChildren(...choices.map(({ id, label }) => {
      const option = select.ownerDocument.createElement('option');
      option.value = id;
      option.text = label;
      option.disabled = !id;
      return option;
    }));
  }
  select.disabled = !state.enabled;
  select.value = state.current ?? '';
}
