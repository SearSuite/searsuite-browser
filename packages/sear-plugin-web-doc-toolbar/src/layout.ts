import { docIcons } from './web/DocToolbarIcons';
export { docToolbarStyles } from './web/DocToolbarStyles';

type Option = readonly [value: string, label: string];
const fonts = ['Arial', 'Calibri', 'Courier New', 'Georgia', 'Helvetica', 'Times New Roman', 'Verdana'];
const sizes = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '36', '48', '72'];
const values = (items: string[], defaultLabel = 'Default'): Option[] => [['', defaultLabel], ...items.map(value => [value, value] as const)];

// All labels, options and artwork in this template are package-owned constants.
function button(id: string, label: string, icon: keyof typeof docIcons, toggle = false): string {
  return `<button type="button" data-testid="doc-${id}" aria-label="${label}" title="${label}"${toggle ? ' disabled aria-pressed="false"' : ''}>${docIcons[icon]}</button>`;
}

function choice(id: string, label: string, options: readonly Option[], icon?: keyof typeof docIcons, selectionOnly = true): string {
  const items = options.map(([value, name]) => `<option value="${value}">${name}</option>`).join('');
  return `<label title="${label}"${icon ? ' class="icon-choice"' : ''}>${icon ? docIcons[icon] : ''}<select aria-label="${label}" data-testid="doc-${id}"${selectionOnly ? ' disabled' : ''}>${items}</select></label>`;
}

function group(label: string, ...controls: string[]): string {
  return `<div role="group" aria-label="${label}">${controls.join('')}</div>`;
}

/** Initial markup for the default document toolbar. Hosts can render it inert until editing is ready. */
export const docToolbarMarkup = '<div class="sear-doc-tools" data-role="doc-toolbar" role="toolbar" aria-label="Document editing">' + [
  group('History', button('undo', 'Undo', 'undo'), button('redo', 'Redo', 'redo')),
  group('Typography', choice('text-block', 'Text block', []), choice('font-family', 'Font family', values(fonts, 'Font family')),
    choice('font-size', 'Font size', values(sizes, 'Font size'))),
  group('Text style', button('bold', 'Bold', 'bold', true), button('italic', 'Italic', 'italic', true),
    button('underline', 'Underline', 'underline', true), button('strike', 'Strikethrough', 'strike', true),
    choice('font-color', 'Text color', [['', 'Default'], ['#25272a', 'Charcoal'], ['#b42318', 'Red'],
      ['#845200', 'Amber'], ['#14734a', 'Green'], ['#245bbc', 'Blue'], ['#7746a1', 'Purple']], 'color')),
  group('Paragraph', choice('line-spacing', 'Line spacing', values(['1', '1.15', '1.5', '2']), 'lineSpacing', false),
    choice('spacing-after', 'Space after paragraph', [['', 'Default'], ...[0, 4, 8, 12, 16, 24].map(n => [String(n), n + ' px'] as const)], 'spacingAfter', false)),
  group('Lists', button('bullet-list', 'Bulleted list', 'bullets'), button('ordered-list', 'Numbered list', 'numbers')),
  group('Insert', button('insert-table', 'Insert table', 'table')),
].join('') + '</div>';
