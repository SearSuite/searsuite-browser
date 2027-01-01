import { DataValidationKind } from '@searsuite/sear-plugin-data-validation';

export const dataValidationKindLabels: Readonly<Record<DataValidationKind, string>> = {
  [DataValidationKind.Dropdown]: 'Dropdown',
  [DataValidationKind.Number]: 'Number',
  [DataValidationKind.Date]: 'Date',
  [DataValidationKind.Text]: 'Text content/length',
  [DataValidationKind.Person]: 'People',
  [DataValidationKind.Checkbox]: 'Checkbox',
  [DataValidationKind.Progress]: 'Progress bar',
  [DataValidationKind.Rating]: 'Rating',
  [DataValidationKind.Document]: 'Online document',
  [DataValidationKind.Link]: 'Link',
  [DataValidationKind.Image]: 'Image in cell',
  [DataValidationKind.Attachment]: 'Attachment',
  [DataValidationKind.IdentityCard]: 'ID number',
  [DataValidationKind.Phone]: 'Mobile number',
  [DataValidationKind.Formula]: 'Custom formula',
};
