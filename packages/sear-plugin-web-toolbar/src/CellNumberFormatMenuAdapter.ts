import type { CellFormat } from '@searsuite/sear-domain-cell-types';
/** Translates between menu choices and stored number formats. */
export abstract class CellNumberFormatMenuAdapter {
  public abstract resolve(label: string): CellFormat | null | undefined;
  public abstract describe(format: CellFormat | null): string;
}
