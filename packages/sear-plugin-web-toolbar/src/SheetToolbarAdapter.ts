import { SearToolbar } from '@searsuite/sear-assembly-plugin';

/** Sheet mounts are replaceable. Editor-level bindings survive until final disposal. */
export abstract class SheetToolbarAdapter extends SearToolbar {
  public abstract override unmount(): void;
  public abstract dispose(): void;
}
