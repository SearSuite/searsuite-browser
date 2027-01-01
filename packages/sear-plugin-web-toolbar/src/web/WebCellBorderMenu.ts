import type { CellBorderPanelAdapter, ApplyBorder } from '../CellBorderPanelAdapter';
import { CellBorderMenuAdapter } from '../CellBorderMenuAdapter';
import { type PresentationCommandBus } from '@searsuite/sear-assembly-commands';
import { type Platform } from '@searsuite/sear-foundation-platform';
import { type OverlayPlugin } from '@searsuite/sear-render';
import type { MenuOverlayAdapter } from '../MenuOverlayAdapter';
import { createWebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import type { SheetBorderPreset, SheetBorderStroke } from '@searsuite/sear-plugin-cell-border';
export { WebCellBorderPanel } from './WebCellBorderPanel';

/** A standalone Sheet border panel participates in the same overlay stack as other Sheet menus. */
export class WebCellBorderMenu extends CellBorderMenuAdapter<Document, HTMLElement> {
  readonly #panel: CellBorderPanelAdapter<Document, HTMLElement>;
  readonly #menu: MenuOverlayAdapter<HTMLElement>;

  public constructor(platform: Platform, commands: PresentationCommandBus, overlays: OverlayPlugin,
    panel: CellBorderPanelAdapter<Document, HTMLElement> = createWebToolbarSurfaces().createBorderPanel(),
    overlay?: MenuOverlayAdapter<HTMLElement>) {
    super();
    this.#panel = panel;
    this.#menu = overlay ?? createWebToolbarSurfaces().createOverlay('sheet.borderMenu', platform, commands, overlays);
  }

  public override applyCurrent(apply: (preset: SheetBorderPreset, stroke: SheetBorderStroke) => void): void {
    this.#panel.applyCurrent(apply);
    this.close();
  }

  public createPanel(context: Document, apply: ApplyBorder, options?: { readonly showLabels?: boolean; readonly clearLabel?: string }) {
    return this.#panel.createPanel(context, apply, options);
  }

  public open(anchor: HTMLElement, apply: (preset: SheetBorderPreset, stroke: SheetBorderStroke) => void): void {
    if (this.#menu.trigger === anchor) return this.close();
    const panel = this.createPanel(anchor.ownerDocument, (preset, stroke) => {
      apply(preset, stroke);
      this.close();
    });
    this.#menu.open(panel, anchor);
  }

  public close(): void {
    this.#menu.close();
  }

  public dispose(): void {
    this.#menu.dispose();
  }
}
