import { WebSheetFilterHeaderBinding } from './WebSheetFilterHeaderBinding';
import { WebFormatPainterBinding } from './WebFormatPainterBinding';
import { WebClearStyleBinding } from './WebClearStyleBinding';
import { WebToolbarLayout, type WebToolbarLayoutPort } from './WebToolbarLayoutFactory';
import { ToolbarControlFactory } from '../ToolbarControlFactory';
import { createWebToolbarSurfaces, type WebToolbarHost, type WebToolbarSurfaces } from './WebToolbarSurfaceFactory';
import { WebCellBorderMenu } from './WebCellBorderMenu';
import { WebSheetFreezeMenu } from './WebSheetFreezeMenu';
import { WebSheetContextMenu } from './WebSheetContextMenu';
import { WebDataValidationFeedback } from './WebDataValidationFeedback';
import { WebSheetSortDialog } from './WebSheetSortDialog';
import { WebSheetFilterDialog } from './WebSheetFilterDialog';
import { WebSheetFindReplaceDialog } from './WebSheetFindReplaceDialog';
import { WebCellHighlightDialog } from './WebCellHighlightDialog';
import { WebDataValidationDialog } from './WebDataValidationDialog';
import { WebCheckboxController } from './checkbox/WebCheckboxController';
import { WebDropdownController } from './dropdown/WebDropdownController';
import { WebCellNumberFormatMenu } from './WebCellNumberFormatMenu';

export type WebToolbarControls = ToolbarControlFactory<WebToolbarHost>;

/** One replaceable construction boundary for native sheet controls. */
export class WebToolbarControlFactory extends ToolbarControlFactory<WebToolbarHost> {
  public constructor(defaultSurfaces?: WebToolbarSurfaces) {
    super();
    // A derived getter may depend on private state initialized only after super() returns.
    if (defaultSurfaces !== undefined && !('defaultSurfaces' in this)) Object.assign(this, { defaultSurfaces });
  }

  public createClearStyleBinding(): ReturnType<WebToolbarControls['createClearStyleBinding']> {
    return new WebClearStyleBinding();
  }

  public createFormatPainterBinding(): ReturnType<WebToolbarControls['createFormatPainterBinding']> {
    return new WebFormatPainterBinding();
  }

  public createSheetFilterHeaderBinding(): ReturnType<WebToolbarControls['createSheetFilterHeaderBinding']> {
    return new WebSheetFilterHeaderBinding();
  }

  public createLayout(): WebToolbarLayoutPort { return new WebToolbarLayout(); }

  public createCellBorderMenu(...[
    platform, commands, overlays, surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createCellBorderMenu']>): ReturnType<WebToolbarControls['createCellBorderMenu']> {
    return new WebCellBorderMenu(platform, commands, overlays, surfaces.createBorderPanel(),
      surfaces.createOverlay('sheet.borderMenu', platform, commands, overlays));
  }

  public createSheetFreezeMenu(...[
    platform, commands, overlays, surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createSheetFreezeMenu']>): ReturnType<WebToolbarControls['createSheetFreezeMenu']> {
    return new WebSheetFreezeMenu(platform, commands, overlays,
      surfaces.createOverlay('sheet.freezeMenu', platform, commands, overlays));
  }

  public createSheetContextMenu(...[
    platform, commands, overlays, i18n, surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createSheetContextMenu']>): ReturnType<WebToolbarControls['createSheetContextMenu']> {
    return new WebSheetContextMenu(platform, commands, overlays, i18n,
      surfaces.createOverlay('sheet.contextMenu', platform, commands, overlays));
  }

  public createDataValidationFeedback(...args: Parameters<WebToolbarControls['createDataValidationFeedback']>): ReturnType<WebToolbarControls['createDataValidationFeedback']> {
    return new WebDataValidationFeedback(...args);
  }

  public createSheetSortDialog(...args: Parameters<WebToolbarControls['createSheetSortDialog']>): ReturnType<WebToolbarControls['createSheetSortDialog']> {
    return new WebSheetSortDialog(...args);
  }

  public createSheetFilterDialog(...args: Parameters<WebToolbarControls['createSheetFilterDialog']>): ReturnType<WebToolbarControls['createSheetFilterDialog']> {
    return new WebSheetFilterDialog(...args);
  }

  public createSheetFindReplaceDialog(...args: Parameters<WebToolbarControls['createSheetFindReplaceDialog']>): ReturnType<WebToolbarControls['createSheetFindReplaceDialog']> {
    return new WebSheetFindReplaceDialog(...args);
  }

  public createCellHighlightDialog(...args: Parameters<WebToolbarControls['createCellHighlightDialog']>): ReturnType<WebToolbarControls['createCellHighlightDialog']> {
    return new WebCellHighlightDialog(...args);
  }

  public createDataValidationDialog(...[
    dialog, commands, queries, selection, platform, selections, canEvaluate, surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createDataValidationDialog']>): ReturnType<WebToolbarControls['createDataValidationDialog']> {
    return new WebDataValidationDialog(dialog, commands, queries, selection, platform, selections, canEvaluate,
      undefined, surfaces.createEvents(platform));
  }

  public createCheckboxController(...[
    bindings, button, surface, platform, commands, queries, validate, surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createCheckboxController']>): ReturnType<WebToolbarControls['createCheckboxController']> {
    return new WebCheckboxController(bindings, button, surface, platform, commands, queries, validate,
      undefined, surfaces);
  }

  public createDropdownController(...[
    bindings, button, surface, platform, commands, queries, observations, configure, input,
    surfaces = this.defaultSurfaces ?? createWebToolbarSurfaces(),
  ]: Parameters<WebToolbarControls['createDropdownController']>): ReturnType<WebToolbarControls['createDropdownController']> {
    return new WebDropdownController(bindings, button, surface, platform, commands, queries, observations, configure, input,
      undefined, surfaces);
  }

  public createCellNumberFormatMenu(...args: Parameters<WebToolbarControls['createCellNumberFormatMenu']>): ReturnType<WebToolbarControls['createCellNumberFormatMenu']> {
    return new WebCellNumberFormatMenu(...args);
  }
}

export function createToolbarControls(surfaces: WebToolbarSurfaces): WebToolbarControls {
  return new WebToolbarControlFactory(surfaces);
}
