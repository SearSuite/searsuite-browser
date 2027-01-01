import { ToolbarLayoutAdapter, type ToolbarSelectionHandler } from '../ToolbarLayoutAdapter';
import type { WebToolbarPanel } from './WebToolbarBindings';
import { createReplicaToolbarFromGroups, groups, type ReplicaToolbarGroup } from './ReplicaToolbar';
import { WebToolbarInsertMenu } from './ReplicaInsertMenu';
import { WebToolbarPopovers } from './ReplicaToolbarPopovers';

export const createReplicaToolbarPopovers: WebToolbarLayoutPort['createPopovers'] =
  (...args) => new WebToolbarPopovers(...args);

export type WebToolbarLayoutPort = ToolbarLayoutAdapter<HTMLElement, KeyboardEvent>;

/** Default two-line toolbar layout. Its menus share the editor's overlay stack. */
export class WebToolbarLayout extends ToolbarLayoutAdapter<HTMLElement, KeyboardEvent> {
  public create(overlay: WebToolbarPanel, unavailable: () => void, select?: ToolbarSelectionHandler,
    available?: (label: string) => boolean, restore?: (anchor: HTMLElement) => void): HTMLElement {
    return createReplicaToolbarFromGroups(this, overlay, groups, unavailable, select, available, restore);
  }

  public createInsertMenu(unavailable: () => void): ReturnType<WebToolbarLayoutPort['createInsertMenu']> {
    return new WebToolbarInsertMenu(unavailable);
  }

  public createPopovers(...args: Parameters<WebToolbarLayoutPort['createPopovers']>): ReturnType<WebToolbarLayoutPort['createPopovers']> {
    return createReplicaToolbarPopovers(...args);
  }
}

export function createReplicaToolbar(...args: Parameters<WebToolbarLayoutPort['create']>): HTMLElement {
  return new WebToolbarLayout().create(...args);
}

/**
 * Builds a static toolbar replica from caller-supplied groups for focused renderer tests.
 *
 * This helper exercises replica-only DOM branches without changing the production toolbar
 * configuration. Production hosts should mount `WebToolbar`, which uses command-backed groups.
 */
export function createReplicaToolbarForTesting(
  overlay: WebToolbarPanel,
  testGroups: readonly ReplicaToolbarGroup[],
  onUnavailableAction: () => void,
): HTMLElement {
  return createReplicaToolbarFromGroups(new WebToolbarLayout(), overlay, testGroups, onUnavailableAction);
}
