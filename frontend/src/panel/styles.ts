import { css } from "lit";

// The application shell inherits HA tokens. Only composition, HTML fallbacks,
// and the intentionally synthetic preview illustrations have local styles.
export const panelStyles = css`
  :host {
    display: block;
    min-height: 0;
    min-width: 0;
    font-family: var(--ha-font-family-body, inherit);
    font-size: var(--ha-font-size-m, inherit);
    font-weight: var(--ha-font-weight-normal, 400);
    line-height: var(--ha-line-height-normal, normal);
    color: var(--primary-text-color);
  }
  *, *::before, *::after { box-sizing: border-box; }
  .shell {
    background: var(--primary-background-color);
    min-height: calc(100dvh - var(--mha-frame-y, 0px));
  }
  .shell:has(> ha-top-app-bar-fixed) {
    height: calc(100dvh - var(--mha-frame-y, 0px));
    min-height: 0;
    overflow: hidden;
  }
  ha-top-app-bar-fixed { height: 100%; }
  h1, h2, h3, p { margin: 0; }
  h1[slot="title"] { font: inherit; }
  h2 {
    font-family: var(--ha-font-family-body, inherit);
    font-size: var(--ha-font-size-xl, 1.25em);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: var(--ha-line-height-normal, normal);
  }
  h3 { font-size: var(--ha-font-size-l, 1.1em); font-weight: var(--ha-font-weight-medium, 500); }
  small, .muted, .description, .page-description { color: var(--secondary-text-color); }
  small, .muted { font-size: var(--ha-font-size-s, .86em); }
  .error { color: var(--error-color); }
  .description { margin-block-start: var(--ha-space-1, 4px); max-width: 64ch; }
  a { color: var(--primary-color); }
  main {
    width: min(100%, 1230px);
    margin-inline: auto;
    padding: var(--ha-space-6, 24px) clamp(12px, 3vw, 32px) max(var(--ha-space-4, 16px), var(--safe-area-inset-bottom, 0px));
  }
  .native-home { max-width: 780px; }
  .native-library, .settings-column, .native-settings, .variable-list { display: grid; gap: var(--ha-space-4, 16px); min-width: 0; }
  .native-library { grid-template-columns: minmax(0, 1fr); gap: var(--ha-space-6, 24px); }
  .native-library > section { min-width: 0; }
  .category-title {
    font-size: var(--ha-font-size-l, 1.1em);
    color: var(--secondary-text-color);
    margin: 0 0 var(--ha-space-2, 8px) var(--ha-space-4, 16px);
  }
  .native-library ha-list-item-button, .native-library ha-list-nav { display: block; min-width: 0; }
  .native-library .module-icon {
    display:grid;place-items:center;flex:none;width:40px;height:40px;
    border-radius:var(--ha-border-radius-circle,50%);
    color:var(--accent-color,var(--primary-color));
    background:color-mix(in srgb,var(--accent-color,var(--primary-color)) 18%,transparent);
  }
  .native-library .module-icon ha-icon { display:block;width:24px;height:24px;--mdc-icon-size:24px; }
  .native-library ha-icon[slot="end"] { color: var(--secondary-text-color); }
  .native-scope-button { margin-inline-end: var(--ha-space-2, 8px); max-width: min(220px, 40vw); }
  .native-scope-button span, .scope-button span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .page-description, main > ha-alert { display: block; margin-bottom: var(--ha-space-4, 16px); }
  .layout { display: grid; grid-template-columns: minmax(0, 1.32fr) minmax(290px, 1fr); align-items: start; gap: var(--ha-space-6, 24px); }
  .layout[data-module-inactive] { grid-template-columns: minmax(0,1fr); max-width: 760px; margin-inline:auto; }
  .layout[data-module-inactive] .module-footer:not([data-pending]) { display:none; }
  .module-section, .module-card-content { min-width: 0; }
  .module-card-content { padding: var(--ha-space-4, 16px); display: grid; gap: var(--ha-space-3, 12px); }
  .module-state { display:grid; grid-template-columns:minmax(0,1fr) max-content; align-items:center; gap:var(--ha-space-3,12px); min-height:40px; }
  .module-state h2 { margin:0; overflow-wrap:anywhere; }
  .module-state-actions { display:flex; align-items:center; justify-content:flex-end; gap:4px; }
  .module-state-actions > * { flex:none; }
  .section-title { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: var(--ha-space-3, 12px); }
  .native-mode-select { min-width: 140px; }
  .native-settings { gap: var(--ha-space-2, 8px); }
  .native-setting {
    width: 100%; min-width: 0; box-sizing: border-box;
    --settings-row-prefix-flex: 1 1 0;
    --settings-row-content-width: 100%;
    --settings-row-content-padding-block: var(--ha-space-2, 8px);
  }
  ha-settings-row.native-setting[data-layout="inline"] { display: flex; align-items: center; }
  ha-settings-row.native-setting[data-layout="stacked"] { display: flex; flex-direction: column; align-items: stretch; }
  .native-setting[data-layout="stacked"] { --settings-row-prefix-flex: none; }
  .native-setting[data-layout="stacked"] .native-setting-content { width: 100%; }
  .native-setting::part(heading) { min-width: 0; overflow-wrap: anywhere; }
  .native-setting > [slot="heading"], .native-setting > [slot="description"] { white-space: normal; overflow-wrap: anywhere; }
  .native-setting:is([data-control-type="boolean"],[data-control-type="color"]) {
    --settings-row-content-width: 64px;
    --settings-row-prefix-flex: 1 1 0;
  }
  ha-settings-row.native-setting[data-layout="inline"]:is([data-control-type="boolean"],[data-control-type="color"]) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 64px);
    align-items: center;
  }
  .native-setting:is([data-control-type="boolean"],[data-control-type="color"]) .native-setting-content { width: 64px; max-width: 100%; min-width: 0; justify-content: flex-end; }
  .native-setting:is([data-control-type="boolean"],[data-control-type="color"]) .setting-input { flex: 1 1 0; min-width: 0; justify-items: end; text-align: end; overflow-wrap: break-word; }
  .native-setting:is([data-control-type="boolean"],[data-control-type="color"]) .setting-input > * { max-width: 100%; }
  .native-setting .input-line > :is(ha-input,input) { width: 0; min-width: 0; }
  .native-setting-content { display: flex; align-items: center; gap: var(--ha-space-1, 4px); width: 100%; min-width: 0; }
  .setting-input { flex: 1; min-width: 0; display: grid; gap: var(--ha-space-1, 4px); }
  .input-line, .range-line { display: flex; align-items: center; gap: var(--ha-space-2, 8px); min-width: 0; }
  .input-line > :is(ha-input,input) { flex: 1; min-width: 0; }
  .native-setting :is(ha-input,ha-select,ha-selector,ha-slider) { width: 100%; min-width: 0; }
  .range-line output { flex: none; color: var(--secondary-text-color); white-space: nowrap; font-size: var(--ha-font-size-s, .86em); font-variant-numeric: tabular-nums; }
  .dashboard-checks { display: grid; gap: var(--ha-space-1, 4px); }
  .actions, .seed-row, .special-add { display: flex; align-items: center; flex-wrap: wrap; gap: var(--ha-space-2, 8px); }
  .native-statusbar { display: flex; align-items: center; justify-content: space-between; gap: var(--ha-space-3, 12px); flex-wrap: wrap; padding: var(--ha-space-3, 12px) var(--ha-space-4, 16px); }
  .module-footer { margin-top: var(--ha-space-4, 16px); min-width: 0; }
  .preview {
    display: flex; flex-direction: column; gap: var(--ha-space-3, 12px);
    position: sticky; top: var(--ha-space-4, 16px); min-width: 0;
    max-height: calc(100dvh - var(--mha-frame-y,0px) - var(--header-height,56px) - var(--mha-page-header-top,0px) - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px) - 40px);
  }
  .preview-content { min-height: 0; overflow-y: auto; }
  .preview > .module-footer { margin: 0; flex: none; }
  .module-footer .save-status { display:flex;align-items:center;justify-content:center;gap:6px;flex:1 1 160px;min-width:0;overflow-wrap:anywhere;font-size:var(--ha-font-size-s,.85em);color:var(--secondary-text-color); }
  .module-footer .save-status ha-icon { --mdc-icon-size:18px;flex:none; }
  .auto-save .native-statusbar { padding:4px 8px; }
  .auto-save[data-pending] .native-statusbar { padding:8px; }
  .preview .module-footer .native-statusbar { align-items: stretch; flex-direction: column; gap: var(--ha-space-2,8px); }
  .preview .module-footer .save-status { flex: none; }
  .preview .module-footer .actions { display:flex;flex-wrap:wrap; }
  .preview .module-footer .actions > * { min-width: 0; width: 100%; }
  .preview .section-title { align-items: baseline; }
  .try, .visual-live { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ha-space-2, 8px); }
  .mha-card-actions, .mha-module-actions, .transfer-inline-actions {
    display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:var(--ha-space-2,8px);min-width:0;
  }
  .mha-card-actions > *, .mha-module-actions > *, .transfer-inline-actions > * { flex:0 1 auto;min-width:0;max-width:100%; }
  .mha-module-actions { padding-inline:var(--ha-space-2,8px); }
  .mha-card-actions { padding:var(--ha-space-2,8px);border-top:1px solid var(--divider-color); }
  .form-grid, .transfer-modules { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,156px),1fr)); gap: var(--ha-space-3, 12px); }
  .special-row { display: grid; gap: var(--ha-space-2, 8px); padding: var(--ha-space-3, 12px); overflow-wrap: anywhere; min-width: 0; }
  .special-add ha-input { flex: 1 1 180px; min-width: 0; }
  .native-transfer ha-selector, .special-row ha-input { width: 100%; min-width: 0; }
  .diag { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: var(--ha-space-2, 8px); margin: 0; overflow-wrap: anywhere; }
  .diag dt { font-weight: var(--ha-font-weight-medium, 500); }
  .diag dd { margin: 0; }
  .special-dialog { display: grid; gap: var(--ha-space-3, 12px); min-width: 0; width:100%; margin-inline:auto; }
  .confirmation-dialog { text-align:center; }
  .mha-dialog-actions { display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:var(--ha-space-3,12px); }
  .color-editor { width:min(100%,380px);gap:var(--ha-space-4,16px); }
  .visual-color-swatch { position: relative; width: 56px; height: 36px; min-height: 36px; padding: 0;
    border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 12px); overflow: hidden;
    background: repeating-conic-gradient(#aaa 0% 25%,#eee 0% 50%) 0 0/12px 12px; }
  .visual-color-swatch > span { display: block; width: 100%; height: 100%; }
  .visual-color-swatch > ha-icon { position: absolute; inset: 0; margin: auto; color: var(--primary-text-color); }
  .color-palette { display:grid; gap:4px; min-width:0; text-align:center; }
  .color-palette-label { font-size:var(--ha-font-size-s,13px); color:var(--secondary-text-color); }
  .color-palette-swatches { display:flex; flex-wrap:wrap; justify-content:center; gap:2px; }
  .color-palette-swatch { appearance:none; display:grid; place-items:center; width:40px;height:40px;
    padding:3px;border:2px solid transparent;border-radius:50%;background:none;cursor:pointer;box-sizing:border-box; }
  .color-palette-swatch > span { display:block;width:30px;height:30px;box-sizing:border-box;border-radius:50%;
    border:1px solid color-mix(in srgb,var(--primary-text-color) 18%,transparent); }
  .color-palette-swatch[aria-pressed="true"] { border-color:var(--primary-color); }
  .color-palette-swatch:focus-visible { outline:2px solid var(--primary-text-color);outline-offset:1px; }
  .color-sample { position:relative; height: 64px; border-radius: var(--ha-card-border-radius); overflow: hidden; background: repeating-conic-gradient(#aaa 0% 25%,#eee 0% 50%) 0 0/16px 16px; }
  .color-sample span { display: block; height: 100%; }
  .color-sample input[type="color"] {position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;padding:0;border:0;cursor:pointer;}
  .color-sample:focus-within {outline:2px solid var(--primary-color);outline-offset:2px;}
  .palette-name-preview {display:flex;justify-content:center;gap:0;padding-block:4px;}
  .palette-name-preview span {width:40px;height:40px;border-radius:50%;border:1px solid var(--divider-color);}
  .palette-name-preview span+span {margin-inline-start:-8px;}
  .palette-name-dialog label {font-size:var(--ha-font-size-s,13px);color:var(--secondary-text-color);}
  .palette-name-dialog input {box-sizing:border-box;min-height:44px;padding:10px 12px;border:1px solid var(--divider-color);border-radius:var(--ha-input-border-radius,var(--ha-border-radius-md,8px));background:var(--secondary-background-color);color:var(--primary-text-color);}
  .variable-swatch { display: inline-block; width: 24px; height: 24px; border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-sm, 4px); }

  /* Preview tiles: the native button still owns its visual interaction states. */
  .palette-generator {display:grid;gap:var(--ha-space-2,8px);padding-top:var(--ha-space-3,12px);border-top:1px solid var(--divider-color);}
  .palette-generator h3 {font-size:var(--ha-font-size-m,14px);font-weight:600;margin:0;}
  .saved-palette {position:relative;min-width:0;}
  .palette-manage {position:absolute;inset-inline-end:6px;top:6px;z-index:1;width:28px;height:28px;min-height:28px;min-width:28px;--palette-manage-radius:min(14px,var(--ha-button-border-radius,var(--ha-border-radius-lg,14px)));border-radius:var(--palette-manage-radius);}
  button.palette-manage,ha-button.palette-manage::part(base) {display:grid;place-items:center;box-sizing:border-box;width:28px;height:28px;min-height:28px;min-width:28px;padding:0;border:0;border-radius:var(--palette-manage-radius);background:color-mix(in srgb,var(--primary-color) 12%,var(--card-background-color));color:var(--primary-color);cursor:pointer;transition:background-color .15s ease;}
  ha-button.palette-manage::part(label) {padding:0;display:grid;place-items:center;}
  .palette-manage ha-icon {--mdc-icon-size:18px;}
  button.palette-manage:hover,ha-button.palette-manage:hover::part(base) {background:color-mix(in srgb,var(--primary-color) 24%,var(--card-background-color));}
  button.palette-manage:focus-visible,ha-button.palette-manage::part(base):focus-visible {outline:2px solid var(--primary-color);outline-offset:1px;}
  .preset-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: var(--ha-space-2, 8px); }
  .visual-catalog { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: var(--ha-space-2, 8px); }
  .clock-catalog { grid-template-columns: repeat(auto-fit,minmax(min(100%,140px),1fr)); }
  .clock-gallery { display:grid; gap:var(--ha-space-2,8px); padding-block:var(--ha-space-2,8px); }
  .clockface-sample { display:block; position:relative; overflow:hidden; isolation:isolate; width:100%; aspect-ratio:26/19; }
  .clockface-context,.clockface-backdrop,.clockface-veil { position:absolute; inset:0; pointer-events:none; }
  .clockface-context { background:repeating-linear-gradient(0deg,transparent 0 12px,var(--divider-color,#aaa) 13px 14px,transparent 15px 27px),linear-gradient(90deg,var(--secondary-background-color,#ddd) 23%,var(--primary-background-color,#eee) 23%); }
  .clockface-backdrop { background-size:cover!important; background-position:center!important; }
  .clockface-sample > svg { position:relative; display:block; width:100%; height:100%; }
  .preset { --preset-radius:var(--ha-button-border-radius,var(--ha-border-radius-lg,16px)); border-radius:var(--preset-radius); }
  ha-button.preset { width: 100%; min-width: 0; display: block; }
  ha-button.preset::part(base) { display: block; width: 100%; height: auto; padding: 0; }
  ha-button.preset::part(label) { display: block; width: 100%; min-width: 0; white-space: normal; padding:0; }
  .preset-name { display: block; padding: var(--ha-space-2, 8px); font-size: var(--ha-font-size-s, .86em); overflow-wrap: anywhere; }
  ha-button.preset[data-selected="true"] .preset-name, button.preset[aria-pressed="true"] .preset-name { color: var(--primary-color); }
  /* Use the native base as the single rounded clipping and border surface.
     The slotted content is rectangular: inheriting its radius through the
     shadow label would round a different box and clip the selection ring. */
  ha-button.preset::part(base), button.preset {
    overflow:hidden; border-radius:var(--preset-radius); box-sizing:border-box;
    border:2px solid color-mix(in srgb,var(--primary-text-color) 16%,transparent);
  }
  button.preset { width:100%;min-width:0;padding:0;background:none; }
  .palette-tile { display:block;min-width:0;background:var(--tile-surface);color:var(--tile-text); }
  ha-button.preset[data-selected="true"]::part(base), button.preset[aria-pressed="true"] { border-color:var(--primary-color); }
  ha-button.preset::part(base):focus-visible, button.preset:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
  ha-button.palette-preset[data-selected="true"] .preset-name, .palette-preset[aria-pressed="true"] .preset-name { color:var(--tile-ink); }
  .palette-tile .preset-name { padding:4px 6px 12px; }
  .palette-sample { display: flex; align-items: center; justify-content: center; height: 59px; padding-inline: 7px; background: transparent; }
  .palette-sample i { width: 29px; max-width: 43%; aspect-ratio: 1; border-radius: 100%; border: 2px solid var(--tile-surface); background: var(--tile-ink); }
  .palette-sample i + i { margin-inline-start: -7px; background: var(--tile-accent); }
  .palette-sample i:last-child { background: var(--tile-card); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tile-ink) 20%, transparent); }
  .shape-sample { display:flex; gap:12px; align-items:stretch; justify-content:center; padding:16px; border-radius:var(--ha-card-border-radius,12px); background:var(--secondary-background-color); }
  .shape-demo-card,.shape-demo-tile { display:grid; align-content:center; justify-items:start; padding:12px; gap:10px; min-width:0; border:1px solid var(--divider-color); background:var(--ha-card-background,var(--card-background-color)); transition:border-radius .15s ease; }
  .shape-demo-card { flex:1 1 65%; border-radius:var(--demo-card); }
  .shape-demo-tile { flex:1 1 35%; border-radius:var(--demo-tile); }
  .shape-sample i { height:5px; width:65%; border-radius:10px; background:var(--divider-color); }
  .shape-demo-actions { display:flex; gap:8px; width:100%; }
  .shape-sample b { display:block; height:24px; width:min(60px,100%); border-radius:var(--demo-button); background:var(--primary-color); opacity:.74; transition:border-radius .15s ease; }
  .shape-demo-actions b:nth-child(2) { opacity:.2; }
  .shape-selector { display:grid; gap:4px; min-width:0; }
  .shape-selector :is(ha-slider,input[type="range"]) { width:100%; min-width:0; }
  .shape-marks { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); font-size:var(--ha-font-size-s,.86em); color:var(--secondary-text-color); }
  .shape-marks span:nth-child(2) { text-align:center; }
  .shape-marks span:last-child { text-align:end; }
  .shape-marks [data-selected] { color:var(--primary-color); font-weight:var(--ha-font-weight-medium,500); }
  .shape-preset-status { display:flex; gap:8px; align-items:center; justify-content:space-between; flex-wrap:wrap; color:var(--secondary-text-color); font-size:var(--ha-font-size-s,.86em); }
  .seed-row ha-input { max-width: 64px; }
  .visual-sample { display: block; width: 100%; max-height: 220px; }
  .gauge-sample { aspect-ratio: 8 / 5; box-sizing: border-box; }
  .visual-catalog .visual-sample { padding: 8px; background: var(--secondary-background-color); }
  .gauge-exceptions {display:grid;gap:12px;} .gauge-exception-row {display:grid;gap:8px;padding:8px 0;border-bottom:1px solid var(--divider-color);} .gauge-exception-row span {overflow-wrap:anywhere;}
  .visual-live strong { font-size: var(--ha-font-size-3xl, 1.8em); }
  .sample-stage {
    background: color-mix(in srgb, var(--sample-surface) 86%, var(--sample-text));
    border-radius: 15px; border: 1px solid var(--divider-color);
    padding: var(--sample-frame-gap); margin: 0; overflow: hidden;
  }
  .sample {
    display: grid; grid-template-columns: 33px minmax(0, 1fr); min-width: 0;
    border-radius: var(--sample-frame-radius); overflow: hidden;
    color: var(--sample-text); background: var(--sample-surface); font-size: .75rem;
    box-shadow: 0 0 0 1px var(--sample-frame-border);
  }
  .sample[data-floating-sidebar] { grid-template-columns:calc(33px + 2 * var(--sample-sidebar-gap)) minmax(0,1fr); }
  .sample[data-floating-sidebar] .sample-rail { margin:var(--sample-sidebar-gap);border-radius:var(--sample-sidebar-radius);border:1px solid var(--sample-border); }
  .sample ha-icon { --mdc-icon-size: 13px; }
  .sample-rail { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 8px 3px; border-inline-end: 1px solid var(--sample-border); background: var(--sample-sidebar); box-shadow:var(--sample-sidebar-shadow); position:relative;z-index:1; }
  .sample-rail span, .sample-metric > span { display: grid; place-items: center; width: 25px; height: 26px; color: var(--sample-muted); }
  .sample .sample-current { border-radius: var(--sample-button); color: var(--sample-primary); background: color-mix(in srgb, var(--sample-primary) 13%, transparent); }
  .sample-user { margin-top: auto; }
  .sample-page { min-width: 0; background: var(--sample-page) center/cover; }
  .sample-header { display: flex; align-items: center; gap: 6px; min-height: 35px; padding: 5px 8px; background: var(--sample-header); backdrop-filter:var(--sample-header-blur); -webkit-backdrop-filter:var(--sample-header-blur); box-shadow:var(--sample-header-shadow); position:relative;z-index:1; border-bottom: 1px solid var(--sample-border); white-space: nowrap; }
  .sample-header strong { font-weight: 660; }
  .sample-tab { display: inline-flex; align-items: center; gap: 4px; color: var(--sample-muted); font-size: .66rem; padding: 4px; }
  .sample-tab.pills { border-radius: 99px; background: color-mix(in srgb, var(--sample-primary) 15%, transparent); }
  .sample-tab.underline { box-shadow: 0 2px var(--sample-primary); }
  .sample-menu { margin-inline-start: auto; display: flex; }
  .sample-body { display: grid; gap: 10px; padding: 13px; }
  .sample-room { display: grid; color: var(--sample-muted); font-size: .64rem; }
  .sample-room strong { color: var(--sample-text); font-size: 1.1rem; font-weight: 710; letter-spacing: -.035em; }
  .sample-card { display: grid; gap: 7px; padding: 11px; background: var(--sample-card); border: 1px solid var(--sample-border); border-radius: var(--sample-radius); box-shadow:var(--sample-card-shadow); }
  .sample-metric { display: flex; gap: 8px; align-items: start; }
  .sample-metric div { display: grid; color: var(--sample-muted); line-height: 1.1; font-size: .65rem; }
  .sample-metric strong { margin-top: 3px; color: var(--sample-text); font-size: 1.22rem; font-weight: 710; letter-spacing: -.055em; }
  .sample-metric small { color: var(--sample-muted); font-size: .74rem; }
  .sample-chart { display: flex; align-items: end; gap: 3px; height: 39px; border-bottom: 1px solid var(--sample-border); padding-bottom: 3px; }
  .sample-chart i { flex: 1; height: var(--bar-height); border-radius: 3px 3px 1px 1px; background: color-mix(in srgb, var(--sample-primary) 58%, transparent); }
  .sample-chart i:nth-child(n+11) { background: color-mix(in srgb, var(--sample-accent) 86%, transparent); }
  .sample-controls { display: flex; flex-wrap: wrap; gap: 6px; }
  .sample-button, .sample-badge { display: inline-flex; align-items: center; gap: 4px; padding: 4px 7px; font-weight: 560; font-size: .65rem; }
  .sample-button { border-radius: var(--sample-button); background: color-mix(in srgb, var(--sample-primary) 14%, var(--sample-card)); }
  .sample-button[data-button="filled"] { background: var(--sample-primary); color: var(--sample-on-primary); }
  .sample-button[data-button="outline"] { background: transparent; box-shadow: inset 0 0 0 1px var(--sample-border); }
  .sample-badge { border: 1px solid var(--sample-border); border-radius: var(--sample-badge); }

  /* Semantic HTML fallbacks only — never replace native shadow-root styling. */
  .native-list-fallback { display: grid; }
  .module-link { display: flex; align-items: center; gap: 16px; padding: 12px 16px; text-decoration: none; color: var(--primary-text-color); }
  .module-link > span:not(.module-icon) { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .native-fallback-header { display: flex; align-items: center; gap: 12px; padding: 8px; }
  .native-fallback-header h1 { flex: 1; font-size: var(--ha-font-size-xl, 1.25em); font-weight: var(--ha-font-weight-medium, 500); }
  .fallback-setting { display: grid; align-items: center; gap: 8px; grid-template-columns: minmax(0,1fr) minmax(0,1fr); }
  .fallback-setting[data-layout="stacked"] { grid-template-columns: minmax(0,1fr); }
  .fallback-setting:is([data-control-type="boolean"],[data-control-type="color"]) { grid-template-columns: minmax(0,1fr) minmax(0,64px); }
  .fallback-setting > div:first-child { display: grid; gap: 4px; overflow-wrap: anywhere; min-width: 0; }
  .native-setting:is([data-control-type="boolean"],[data-control-type="color"]) .native-setting-content { justify-self: end; }
  .native-setting .range-line { flex-wrap: wrap; }
  .native-setting .range-line > ha-slider { flex: 1 1 60px; min-width: 0; }
  .native-setting .range-line output { white-space: normal; }
  :is(button,input,select,textarea) { font: inherit; color: inherit; max-width: 100%; min-width: 0; }
  button { cursor: pointer; min-height: 40px; }
  button:disabled { cursor: default; }
  button.icon-button { min-width: 36px; min-height: 36px; padding: 0; }
  :is(input,select,textarea) { accent-color: var(--primary-color); }
  input:not([type="checkbox"]):not([type="color"]), select, textarea { width: 100%; }
  input[type="color"] { width: 100%; }
  textarea { resize: vertical; }
  :is(button,input,select,textarea,summary,a):focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  @media (max-width: 700px) {
    .layout { grid-template-columns: minmax(0,1fr); }
    .preview { position: static; max-height: none; }
    .preview-content { overflow: visible; }
    .module-footer:not([data-pending]) { display: none; }
    main:has(.module-footer[data-pending]) { padding-bottom: calc(100px + var(--safe-area-inset-bottom,0px)); }
    .module-footer[data-pending] {
      position: fixed; z-index: 5; margin: 0;
      left: max(12px,calc(var(--safe-area-inset-left,0px) + 8px));
      right: max(12px,calc(var(--safe-area-inset-right,0px) + 8px));
      bottom: max(12px,calc(var(--safe-area-inset-bottom,0px) + 8px));
      width: auto;
    }
    .module-footer[data-pending] > :is(ha-card,.fallback-card,.native-statusbar) {
      background: Canvas !important; background-image: linear-gradient(var(--card-background-color,transparent),var(--card-background-color,transparent)) !important;
      border-radius: var(--ha-card-border-radius,20px);
      box-shadow: var(--ha-box-shadow-l,0 6px 24px #0003) !important;
    }
    .module-footer .native-statusbar { flex-direction: column; align-items: stretch; gap: 8px; padding: 12px; }
    .module-footer .save-status { flex: none; }
    .module-footer .actions { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); }
    .module-footer .actions > * { width: 100%; min-width: 0; }
    .sample-stage { width: min(100%,420px); }
    .module-card-content { padding: var(--ha-space-3,12px); }
    .native-setting { --settings-row-content-padding-block: var(--ha-space-2, 8px); }
    ha-settings-row.native-setting { padding-inline: var(--ha-space-2, 8px); }
    .native-setting::part(heading) { padding-inline-end: var(--ha-space-2, 8px); }
    .native-setting-content { gap: 2px; }
  }
  @media (max-width: 480px) {
    .native-scope-button span, .native-scope-button ha-icon[slot="end"], .scope-button span { display: none; }
    .preset-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  }
`;
