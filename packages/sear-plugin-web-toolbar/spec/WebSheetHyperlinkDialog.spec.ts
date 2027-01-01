import { WebSheetHyperlinkDialog } from '../src/web/WebSheetHyperlinkDialog';

function mount(label: string, target?: string) {
  const dialog = new WebSheetHyperlinkDialog();
  const apply = jest.fn(() => 'stay open');
  dialog.open(label, apply, () => {}, target);
  const host = document.querySelector<HTMLDialogElement>('.sear-hyperlink-dialog')!;
  return {
    apply,
    field: (name: string) => host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!,
    tab: (kind: string) => host.querySelector<HTMLButtonElement>(`[data-kind="${kind}"]`)!.click(),
    submit: () => host.querySelector<HTMLButtonElement>('[type=submit]')!.click(),
  };
}

const original = HTMLDialogElement.prototype.showModal;
beforeEach(() => { HTMLDialogElement.prototype.showModal = jest.fn(); });
afterEach(() => {
  HTMLDialogElement.prototype.showModal = original;
  document.querySelector('.sear-hyperlink-dialog')?.remove();
});

it('BUG-1399 reopens the original worksheet and cell rather than defaulting to A1', () => {
  const { field, tab, submit, apply } = mount('Go', '#Sheet2!D9');
  tab('workbook');
  expect(field('cell').value).toBe('D9');
  expect(field('sheet').value).toBe('Sheet2');
  submit();
  expect(apply).toHaveBeenCalledWith({ kind: 'workbook', target: '#Sheet2!D9', label: 'Go' });
});

it('BUG-1400 validates the selected tab and keeps the other drafts', () => {
  const { field, tab, submit, apply } = mount('Go');
  field('web').value = 'bad';
  tab('workbook');
  submit();
  expect(apply).toHaveBeenCalledTimes(1);
  tab('web');
  expect(field('web').value).toBe('bad');
});

it('BUG-1419 retains multiline labels and intentional spaces', () => {
  const { field, submit, apply } = mount(' a\nb ');
  expect(field('label').value).toBe(' a\nb ');
  submit();
  expect(apply).toHaveBeenCalledWith(expect.objectContaining({ label: ' a\nb ' }));
});
