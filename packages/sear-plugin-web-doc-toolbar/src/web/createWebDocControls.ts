import type { CreateDocTableSizePicker } from '../DocTableSizePickerAdapter';
import type { DocActionPanelAdapter } from '../DocActionPanelAdapter';
import { WebDocActionPanel } from './DocActionMenuPanel';
import { WebDocTableSizePicker } from './DocTableSizePicker';

export type WebDocActions = DocActionPanelAdapter<HTMLElement, KeyboardEvent, DOMRect, Element, EventTarget>;

/** Default controls are selected only when the host does not supply its own. */
export function createWebDocActions(): WebDocActions {
  return new WebDocActionPanel();
}

export const createWebDocPicker: CreateDocTableSizePicker<HTMLButtonElement, HTMLElement, KeyboardEvent> =
  (...args) => new WebDocTableSizePicker(...args);
