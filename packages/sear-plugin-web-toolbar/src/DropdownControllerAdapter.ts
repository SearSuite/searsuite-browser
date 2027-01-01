import type { DropdownCellInput } from '@searsuite/sear-plugin-dropdown';
/** Value picker for the active dropdown cell. */
export abstract class DropdownControllerAdapter {
  public abstract open(input: DropdownCellInput): void;
  public abstract destroy(): void;
}
