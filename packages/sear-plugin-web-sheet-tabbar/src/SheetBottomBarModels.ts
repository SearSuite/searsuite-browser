import { type WorkbookTabDragInput, type WorkbookSheetRelativeMove } from '@searsuite/sear-assembly-workbook-kernel';

/** Stable sheet item data shared by all tab-bar renderers. */
export interface SheetTabBarItem {
  /** Stable sheet key used by the action callbacks. */
  readonly id: string;
  /** Display label of the sheet tab. */
  readonly name: string;
  /** True for the sheet currently shown in the workbook. */
  readonly active: boolean;
  /** Optional tab accent chosen for this sheet. */
  readonly color?: string;
}

/** Platform-neutral view model for the sheet tabs segment. */
export interface SheetTabBarModel {
  /** Sheet tabs in workbook order. */
  readonly sheets: readonly SheetTabBarItem[];
  /** Requests a new sheet from the workbook host. */
  readonly onAddSheetClick: () => void;
  /** Requests activation of a sheet by identifier. */
  readonly onActivateSheetClick: (sheetId: string) => void;
  /** Routes history shortcuts from a focused sheet tab to the workbook. */
  readonly onHistory?: (direction: 'undo' | 'redo') => void;
  /** Cancels a pending move without changing the selected sheet. */
  readonly onCancelCut?: () => void;
  /** Submits an edited tab label for validation. */
  readonly onRenameSheet?: (sheetId: string, name: string) => string | null;
  /** Requests removal of the identified sheet. */
  readonly onDeleteSheet?: (sheetId: string) => void;
  /** Dispatches a tab gesture and reads the current valid drop destination. */
  readonly onTabDrag?: (input: WorkbookTabDragInput) => WorkbookSheetRelativeMove | null;
  /** Moves a sheet before or after a target tab. */
  readonly onMoveSheet?: (sheetId: string, targetSheetId: string, before: boolean) => void;
}

/** Platform-neutral view model for status and zoom controls. */
export interface SheetStatusBarModel {
  /** Summary displayed beside the sheet tabs. */
  readonly statusText: string;
  /** Formatted label for the current zoom level. */
  readonly zoomText: string;
  /** Indicates whether the current row and column are highlighted. */
  readonly focusHighlightEnabled?: boolean;
  /** Opens the view options supplied by the host. */
  readonly onViewOptionsClick?: () => void;
  /** Controls whether zoom actions are available. */
  readonly zoomEnabled: boolean;
  /** Requests the next smaller zoom level. */
  readonly onZoomOutClick: () => void;
  /** Requests the next larger zoom level. */
  readonly onZoomInClick: () => void;
}
