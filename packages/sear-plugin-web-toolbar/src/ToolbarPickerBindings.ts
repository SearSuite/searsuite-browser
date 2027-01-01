import type { ToolbarBindingsAdapter } from './ToolbarBindingsAdapter';

export function registerToolbarPicker<T, K, C>(bindings: ToolbarBindingsAdapter<T, K, C>, kind: 'checkbox' | 'dropdown') {
  const key = 'sheet.' + kind;
  return {
    shortcut: bindings.shortcut(key, kind === 'checkbox' ? 130 : 150, kind === 'dropdown'),
    panel: bindings.panel(key),
  };
}
