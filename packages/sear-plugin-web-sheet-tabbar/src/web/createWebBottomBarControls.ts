import type { SheetStatusBarAdapter } from '../SheetStatusBarAdapter';
import type { SheetTabBarAdapter } from '../SheetTabBarAdapter';
import { WebSheetStatusBar } from './WebSheetStatusBar';
import { WebSheetTabBar } from './WebSheetTabBar';

interface Controls {
  readonly tabBar: SheetTabBarAdapter<HTMLElement, KeyboardEvent>;
  readonly statusBar: SheetStatusBarAdapter<HTMLElement>;
}

/** Defaults are local to one mount. Never allocate adapters for overridden controls. */
export function createWebBottomBarControls(options: Partial<Controls>): Controls {
  return {
    tabBar: options.tabBar ?? new WebSheetTabBar(),
    statusBar: options.statusBar ?? new WebSheetStatusBar(),
  };
}
