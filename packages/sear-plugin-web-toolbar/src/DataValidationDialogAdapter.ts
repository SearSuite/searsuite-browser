import type { PositionedRangeRule } from '@searsuite/sear-domain-matrix';
import type { DataValidationKind, DataValidationRule } from '@searsuite/sear-plugin-data-validation';
/** Validation rule editor with optional management list position. */
export abstract class DataValidationDialogAdapter {
  public abstract openCreate(kind?: DataValidationKind, existing?: PositionedRangeRule<DataValidationRule>, cancel?: () => void, saved?: () => void): void;
  public abstract openManage(state?: { scope: 'selection' | 'sheet'; scrollTop: number }): void;
  public abstract destroy(): void;
}
