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
`;
