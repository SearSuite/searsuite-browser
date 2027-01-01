/** Selection bounds used to filter the conditional formatting rule list. */
export type ConditionalRuleBounds = {
  /** Zero-based index of the first selected row. */
  top: number;
  /** Zero-based index of the first selected column. */
  left: number;
  /** Inclusive zero-based index of the last selected row. */
  bottom: number;
  /** Inclusive zero-based index of the last selected column. */
  right: number;
};
/** One rendered rule with its position in the shared priority order. */
export type ConditionalRuleRow<TTarget> = {
  /** Sort position across all rule providers. Lower numbers appear first. */
  priority: number;
  /** Row target to append to the rule list after sorting. */
  node: TTarget;
};
/** Contributes additional rule rows for the requested scope. */
export type ConditionalRuleExtension<TTarget> = (
  scope: 'selection' | 'sheet',
  bounds: ConditionalRuleBounds | null,
  render: () => void
) => ConditionalRuleRow<TTarget>[];
