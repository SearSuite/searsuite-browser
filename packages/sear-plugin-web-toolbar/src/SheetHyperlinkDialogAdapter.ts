export type SheetHyperlinkKind = 'web' | 'workbook' | 'email';

export interface SheetHyperlinkDraft {
  readonly kind: SheetHyperlinkKind;
  readonly label: string;
  readonly target: string;
}

export abstract class SheetHyperlinkDialogAdapter {
  public abstract open(label: string, onApply: (draft: SheetHyperlinkDraft) => string | null, onClose: () => void, target?: string): void;
  public abstract destroy(): void;
}
