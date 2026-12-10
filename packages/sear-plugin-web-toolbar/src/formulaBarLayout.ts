export const formulaBarStyles = `
.sear-formula-bar{
  display:flex;align-items:flex-start;width:100%;box-sizing:border-box;
  padding:3px 8px 3px 18px;border-bottom:1px solid #dde1e5;background:#fff;
  color:#293b34;font:13px/18px system-ui,sans-serif;
}
.sear-formula-bar *{box-sizing:border-box}
.sear-formula-bar__name{
  flex:0 0 54px;min-width:0;height:24px;padding:0;border:0;border-radius:3px;text-align:left;
  background:transparent;color:#414953;font:500 12px/24px system-ui,sans-serif;font-variant-numeric:tabular-nums;
}
.sear-formula-bar__divider{flex:0 0 1px;height:14px;margin:5px 4px;background:#d9dde1}
.sear-formula-bar__name:focus-visible,.sear-formula-bar__button:focus-visible{outline:2px solid #277c67;outline-offset:-1px}
.sear-formula-bar__button{
  display:grid;place-items:center;flex:0 0 24px;width:24px;height:24px;padding:0;border:0;
  border-radius:4px;background:transparent;color:#5e7067;font:15px/1 system-ui,sans-serif;cursor:pointer;
}
.sear-formula-bar__button:hover{background:#edf3f0;color:#245f50}
.sear-formula-bar__button[data-role="confirm"]{color:#25745f}
.sear-formula-bar__button[data-role="function"]{color:#69727c;font:italic 13px/1 Georgia,serif}
.sear-formula-bar__editor{display:flex;align-items:flex-start;flex:1;min-width:0}
.sear-formula-bar__input{
  flex:1;min-width:0;height:24px;padding:3px 4px 3px 0;border:0;outline:0;
  border-radius:0;background:transparent;color:#24332b;caret-color:#2563eb;font:inherit;resize:none;overflow:auto;
}
.sear-formula-bar__input::placeholder{color:#6f7780;font-size:12px}
.sear-formula-bar[data-expanded="true"] .sear-formula-bar__input{height:96px}
.sear-formula-bar__expand::before{
  content:"";width:6px;height:6px;box-sizing:border-box;border:solid currentColor;
  border-width:0 1.5px 1.5px 0;transform:translateY(-1.5px) rotate(45deg);
}
.sear-formula-bar[data-expanded="true"] .sear-formula-bar__expand::before{transform:translateY(1.5px) rotate(225deg)}
.sear-formula-bar[data-editing="false"] [data-role="cancel"],.sear-formula-bar[data-editing="false"] [data-role="confirm"]{display:none}
`;

function button(role: string, label: string, text: string, className = ''): string {
  return `<button type="button" class="sear-formula-bar__button${className}" data-role="${role}" aria-label="${label}" title="${label}">${text}</button>`;
}

/** Initial formula bar shared by server-rendered workspaces and the interactive adapter. */
export const formulaBarMarkup = `<div class="sear-formula-bar" data-expanded="false" data-editing="false">
  <input type="text" class="sear-formula-bar__name" aria-label="Name box" title="Name box">
  <span class="sear-formula-bar__divider" aria-hidden="true"></span>
  ${button('function', 'Insert formula', 'fx')}
  <div class="sear-formula-bar__editor">
    <textarea class="sear-formula-bar__input" aria-label="Formula bar" placeholder="Enter a value or formula" rows="1" spellcheck="false"></textarea>
    ${button('cancel', 'Cancel edit', '×')}${button('confirm', 'Confirm input', '✓')}
    ${button('expand', 'Expand formula bar', '', ' sear-formula-bar__expand')}
  </div>
</div>`;
