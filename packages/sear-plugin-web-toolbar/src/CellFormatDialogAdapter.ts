import type { CellFormat } from '@searsuite/sear-domain-cell-types';
import type { SheetHorizontalAlignment, SheetVerticalAlignment } from '@searsuite/sear-plugin-alignment';
import { SheetBorderPreset, type SheetBorderStroke, type SheetCellBorder } from '@searsuite/sear-plugin-cell-border';
import type { SheetCellProtection, SheetCellProtectionSelection } from '@searsuite/sear-plugin-cell-format';

export interface CellFormatDialogSections {
  readonly currentAlignment?: string | null | undefined;
  readonly currentVerticalAlignment?: string | null | undefined;
  readonly currentBorder?: SheetCellBorder | null | undefined;
  readonly currentFill?: string | null | undefined;
  readonly currentTextStyle?: Readonly<Record<string, unknown>> | undefined;
  readonly currentWrap?: boolean | undefined;
  readonly currentIndent?: number | undefined;
  readonly currentProtection?: SheetCellProtectionSelection | undefined;
  readonly textStyleEnabled: boolean;
  readonly onApplyAlignment: (value: SheetHorizontalAlignment) => void;
  readonly onApplyVerticalAlignment: (value: SheetVerticalAlignment) => void;
  readonly onApplyWrap?: ((value: boolean) => void) | undefined;
  readonly onApplyIndent?: ((value: number) => void) | undefined;
  readonly onApplyProtection?: ((value: Partial<SheetCellProtection>) => void) | undefined;
  readonly onApplyTextStyle: (attrs: Readonly<Record<string, unknown>>) => void;
  readonly onApplyBorder: (preset: SheetBorderPreset, stroke: SheetBorderStroke) => void;
  readonly onApplyFill: (value: string | null) => void;
}

export interface CellFormatDialogOptions {
  readonly currentFormat: CellFormat | null;
  readonly sampleValue?: unknown;
  readonly onApply: (format: CellFormat | null) => void;
  readonly sections?: CellFormatDialogSections | undefined;
  readonly groupChanges?: (apply: () => void) => void;
}

/** Platform-neutral settings surface for number and cell formats. */
export abstract class CellFormatDialogAdapter {
  public static readonly symbol = Symbol.for('CellFormatDialogAdapter');
  public abstract open(options: CellFormatDialogOptions): void;
  public abstract destroy(): void;

  protected readBorder(border?: SheetCellBorder | null): { preset: SheetBorderPreset; stroke: SheetBorderStroke } | null {
    if (!border) return null;
    const sides = [SheetBorderPreset.Top, SheetBorderPreset.Bottom, SheetBorderPreset.Left, SheetBorderPreset.Right]
      .filter((side) => border[side]);
    if (sides.length !== 1 && sides.length !== 4) return null;
    const stroke = border[sides[0]!]!;
    if (sides.some((side) => border[side]?.style !== stroke.style || border[side]?.color !== stroke.color)) return null;
    return { preset: sides.length === 4 ? SheetBorderPreset.All : sides[0]!, stroke };
  }
}
