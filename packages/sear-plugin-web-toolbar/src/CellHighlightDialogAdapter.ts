import type { PositionedRangeRule } from '@searsuite/sear-domain-matrix';
import type { CellHighlightRule, CellHighlightCondition } from '@searsuite/sear-plugin-cell-highlight';
/** Create, edit and manage conditional highlight rules. */
export abstract class CellHighlightDialogAdapter {
  public abstract openCreate(condition?: CellHighlightCondition, cancel?: () => void, editing?: PositionedRangeRule<CellHighlightRule>): void;
  public abstract openManage(scope?: 'selection' | 'sheet', scrollTop?: number): void;
  public abstract destroy(): void;
}
