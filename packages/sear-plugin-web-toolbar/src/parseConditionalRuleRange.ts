import { columnLabelToIndex } from '@searsuite/sear-foundation-utils';

/** Reads an inclusive A1 cell range and normalizes the bounds. */
export function parseConditionalRuleRange(value: string): { anchor: [number, number]; focus: [number, number] } | null {
  const match = /^([A-Z]+)([1-9]\d*)(?::([A-Z]+)([1-9]\d*))?$/i.exec(value.trim());
  if (!match) return null;
  const first: [number, number] = [Number(match[2]) - 1, columnLabelToIndex(match[1]!)];
  const last: [number, number] = [Number(match[4] ?? match[2]) - 1, columnLabelToIndex(match[3] ?? match[1]!)];
  if (![...first, ...last].every(Number.isSafeInteger)) return null;
  return {
    anchor: [Math.min(first[0], last[0]), Math.min(first[1], last[1])],
    focus: [Math.max(first[0], last[0]), Math.max(first[1], last[1])],
  };
}
