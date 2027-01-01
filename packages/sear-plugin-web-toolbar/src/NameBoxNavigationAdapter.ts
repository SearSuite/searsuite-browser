import { columnLabelToIndex } from '@searsuite/sear-foundation-utils';

export type NameBoxRange = { anchor: [number, number]; focus: [number, number] };

/** Lookup for references entered in the name box. Keeps the original token for existing workbook hosts. */
export abstract class NameBoxNavigationAdapter {
  public static readonly symbol = Symbol.for('WebNameBoxNavigation');
  public abstract findSheet(name: string): { readonly shape: readonly number[]; select(range: NameBoxRange): void } | undefined;
}

export function parseAddress(
  text: string,
  shape: readonly number[]
): NameBoxRange | null {
  const address = text.trim();
  const columns = /^([A-Z]+):([A-Z]+)$/i.exec(address);
  if (columns) {
    return { anchor: [0, columnLabelToIndex(columns[1])], focus: [shape[0] - 1, columnLabelToIndex(columns[2])] };
  }
  const rows = /^([1-9]\d*):([1-9]\d*)$/.exec(address);
  if (rows) {
    return { anchor: [Number(rows[1]) - 1, 0], focus: [Number(rows[2]) - 1, shape[1] - 1] };
  }
  const match = /^\$?([A-Z]+)\$?([1-9]\d*)(?::\$?([A-Z]+)\$?([1-9]\d*))?$/i.exec(address);
  if (!match) return null;
  const anchor: [number, number] = [Number(match[2]) - 1, columnLabelToIndex(match[1])];
  const focus: [number, number] = [Number(match[4] ?? match[2]) - 1, columnLabelToIndex(match[3] ?? match[1])];
  if (![...anchor, ...focus].every(Number.isSafeInteger)) return null;
  return { anchor, focus };
}
