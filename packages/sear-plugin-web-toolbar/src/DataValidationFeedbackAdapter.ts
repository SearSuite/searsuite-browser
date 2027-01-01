import { ReadDataValidationCellRulesQuery, ReadDataValidationIssueQuery } from '@searsuite/sear-plugin-data-validation';
import type { SheetQueryRegistry } from '@searsuite/sear-assembly-commands';

export function readValidationFeedback(queries: SheetQueryRegistry, point: [number, number]) {
  const issue = queries.has(ReadDataValidationIssueQuery) ? queries.run(ReadDataValidationIssueQuery, point) : null;
  if (issue) return { invalid: true, text: issue.message };
  const text = queries.has(ReadDataValidationCellRulesQuery)
    ? queries.run(ReadDataValidationCellRulesQuery, point).find(({ rule }) => rule.inputMessage?.trim())?.rule.inputMessage
    : undefined;
  return text ? { invalid: false, text } : null;
}

/** Displays the validation issue or input prompt for a single selected cell. */
export abstract class DataValidationFeedbackAdapter {
  public abstract refresh(): void;
  public abstract destroy(): void;
}
