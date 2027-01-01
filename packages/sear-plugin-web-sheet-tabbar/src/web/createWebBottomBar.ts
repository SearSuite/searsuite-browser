import type { Platform } from '@searsuite/sear-foundation-platform';
import type { WebToolbarSurfaces } from '@searsuite/sear-plugin-web-toolbar';
import type { WorkbookBottomBarAdapter } from '../SheetBottomBarAdapter';
import { WebBottomBar, type WebBottomBarMountOptions } from './WebBottomBar';

/** Pass a platform for standalone controls or 'active-sheet' to use the mounted Sheet's platform. */
export function createWebBottomBar(
  platform: Platform | 'active-sheet', surfaces?: WebToolbarSurfaces,
): WorkbookBottomBarAdapter<HTMLElement, WebBottomBarMountOptions> {
  return new WebBottomBar(platform, surfaces);
}
