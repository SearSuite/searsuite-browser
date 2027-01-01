/** Shared panel presentation for contextual Doc menus. */
export const docActionPanelStyles = `.sear-doc-action-panel { position: fixed; width: 190px; max-height: calc(100vh - 16px); overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; border: 1px solid #e2e7ef; border-radius: 10px; background: #fff; box-shadow: 0 8px 28px #23304426, 0 2px 6px #2330440d; padding: 5px; pointer-events: auto; }
.sear-doc-action-title { padding: 6px 9px 5px; color: #697587; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.sear-doc-action-panel label { display: flex; align-items: center; gap: 12px; padding: 8px 10px; }
.sear-doc-action-panel select { border: none; background: transparent; color: #315dd8; font: inherit; }
.sear-doc-action-panel button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: #263143; border-radius: 5px; padding: 8px 10px; }
.sear-doc-action-panel button:hover:not(:disabled), .sear-doc-action-panel button:focus-visible { background: #edf3ff; color: #315dd8; outline: none; }
.sear-doc-action-panel button[data-destructive="true"] { color: #bd3037; border-top: 1px solid #e2e7ef; border-radius: 0 0 5px 5px; }
.sear-doc-action-panel button[data-destructive="true"]:hover:not(:disabled) { color: #a82027; background: #fff0f0; }
.sear-doc-action-panel button[data-destructive="true"] + button { border-top: 1px solid #e2e7ef; }
.sear-doc-action-panel button:disabled { color: #a1a9b5; cursor: default; }`;
