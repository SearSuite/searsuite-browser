import { SearToolbar } from '@searsuite/sear-assembly-plugin';

/** A standalone document mount owns its subscriptions and insertion controls. */
export abstract class DocToolbarAdapter extends SearToolbar {
  public override unmount(): void { this.destroy(); }
}
