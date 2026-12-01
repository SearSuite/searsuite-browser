export const formulaBarStyles = `
.sear-formula-bar{display:flex;align-items:stretch;gap:0;min-height:37px;width:100%;border-top:1px solid #dce2e4;border-bottom:1px solid #cbd4d6;background:#fff;color:#263238;font:13px/1.4 system-ui,sans-serif}
.sear-formula-bar *{box-sizing:border-box}
.sear-formula-bar__name{flex:0 0 92px;min-width:0;padding:0 9px;border:0;border-right:1px solid #dce2e4;outline:none;color:#263238;background:#fff;font:inherit}
.sear-formula-bar__name:focus{box-shadow:inset 0 0 0 2px #277c67}
.sear-formula-bar__controls{display:flex;align-items:center;flex:0 0 auto;min-height:36px;padding:0 5px;gap:2px;border-right:1px solid #e4e9ea}
.sear-formula-bar__button{display:grid;place-items:center;flex:0 0 26px;width:26px;height:26px;padding:0;border:0;border-radius:4px;background:transparent;color:#657276;font:16px/1 system-ui,sans-serif;cursor:pointer}
.sear-formula-bar__button:hover{background:#edf3f1;color:#245f50}
.sear-formula-bar__button:focus-visible{outline:2px solid #277c67;outline-offset:1px}
.sear-formula-bar__button[data-role="confirm"]{color:#25745f}
.sear-formula-bar__button[data-role="function"]{font-style:italic;font-family:Georgia,serif;font-weight:700}
.sear-formula-bar__editor{display:flex;align-items:stretch;flex:1 1 auto;min-width:0}
.sear-formula-bar__input{display:block;flex:1 1 auto;width:100%;height:35px;min-height:35px;min-width:0;resize:none;padding:8px 10px 6px;border:0;outline:none;background:transparent;color:#202d30;font:13px/20px system-ui,sans-serif;overflow:auto;white-space:pre-wrap}
.sear-formula-bar__input:focus{box-shadow:inset 0 -2px #277c67}
.sear-formula-bar[data-expanded="true"] .sear-formula-bar__input{height:105px;min-height:105px}
.sear-formula-bar__expand{align-self:flex-start;margin:5px 5px 0 0;font-size:14px}
.sear-formula-bar[data-editing="false"] [data-role="cancel"],.sear-formula-bar[data-editing="false"] [data-role="confirm"]{display:none}
@media(max-width:520px){.sear-formula-bar__name{flex-basis:72px}.sear-formula-bar__controls{padding:0 2px}.sear-formula-bar__input{padding-left:7px}}
`;

function button(role: string, label: string, text: string, className = ''): string {
  return `<button type="button" class="sear-formula-bar__button${className}" data-role="${role}" aria-label="${label}" title="${label}">${text}</button>`;
}

/** Initial formula bar shared by server-rendered workspaces and the interactive adapter. */
export const formulaBarMarkup = `<div class="sear-formula-bar" data-expanded="false" data-editing="false">
  <input type="text" class="sear-formula-bar__name" aria-label="Name box" title="Name box">
  <div class="sear-formula-bar__controls">
    ${button('cancel', 'Cancel edit', '×')}${button('confirm', 'Confirm input', '✓')}${button('function', 'Insert formula', 'fx')}
  </div>
  <div class="sear-formula-bar__editor">
    <textarea class="sear-formula-bar__input" aria-label="Formula bar" rows="1" spellcheck="false"></textarea>
    ${button('expand', 'Expand formula bar', '⌄', ' sear-formula-bar__expand')}
  </div>
</div>`;
