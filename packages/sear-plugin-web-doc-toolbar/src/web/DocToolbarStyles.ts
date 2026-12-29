// Scoped to the document surface so hosts can mount it alongside other toolbars.
export const docToolbarStyles = `
.sear-doc-tools {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px;
  padding: 6px 0; border-block: 1px solid var(--searsuite-border, #dedfe2);
  color: var(--searsuite-text, #27292d); font: 13px/1.2 system-ui, sans-serif;
}
.sear-doc-tools:empty { display: none; }
.sear-doc-tools [role="group"] { display: inline-flex; align-items: center; gap: 2px; }
.sear-doc-tools [role="group"] + [role="group"] { border-inline-start: 1px solid var(--searsuite-border, #dedfe2); padding-inline-start: 8px; }
.sear-doc-tools button, .sear-doc-tools label {
  box-sizing: border-box; min-width: 32px; height: 32px; border: 0; border-radius: 5px;
  display: inline-flex; align-items: center; justify-content: center; gap: 3px;
  margin: 0; padding: 4px; color: inherit; background: transparent; font: inherit;
}
.sear-doc-tools button, .sear-doc-tools select { cursor: pointer; }
.sear-doc-tools select { font: inherit; background: transparent; color: inherit; border: 0; max-width: 11ch; }
.sear-doc-tools button:hover:enabled, .sear-doc-tools label:hover:not(:has(:disabled)),
.sear-doc-tools [aria-pressed="true"] { background: var(--searsuite-hover, #efeff2); }
.sear-doc-tools button:disabled, .sear-doc-tools label:has(:disabled) { opacity: .5; }
.sear-doc-tools label { position: relative; }
.sear-doc-tools .icon-choice select { position: absolute; inset: 0; width: 100%; max-width: none; height: 100%; opacity: 0; }
.sear-doc-tools .icon-choice:focus-within, .sear-doc-tools button:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
.sear-doc-table-picker { position: fixed; z-index: 1000; padding: 10px; border: 1px solid #e2e7ef; border-radius: 10px; background: #fff; color: #263143; box-shadow: 0 8px 28px #23304426, 0 2px 6px #2330440d; font: 13px/1.4 system-ui, sans-serif; }
.sear-doc-table-picker[hidden] { display: none; }
.sear-doc-table-picker-grid { display: grid; grid-template-columns: repeat(10, 18px); gap: 3px; }
.sear-doc-table-picker-grid button { width: 18px; height: 18px; padding: 0; border: 1px solid #d1d6df; border-radius: 2px; background: #fff; cursor: pointer; }
.sear-doc-table-picker-grid button[data-highlighted="true"] { border-color: #7798ef; background: #dce7ff; }
.sear-doc-table-picker-grid button:focus-visible { outline: 2px solid #3267fa; outline-offset: -2px; }
.sear-doc-table-picker output { display: block; margin: 0 0 8px; color: #536075; font-variant-numeric: tabular-nums; }
`;
