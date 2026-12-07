import { css } from "lit";

// The application shell inherits HA tokens. Only composition, HTML fallbacks,
// and the intentionally synthetic preview illustrations have local styles.
export const panelStyles = css`
  :host {
    display: block;
    min-height: 100%;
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
  ha-top-app-bar-fixed { height: calc(100dvh - var(--mha-frame-y, 0px)); }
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
  .native-library ha-icon[slot="start"] { color: var(--primary-color); }
  .native-library ha-icon[slot="end"] { color: var(--secondary-text-color); }
  .native-scope-button { margin-inline-end: var(--ha-space-2, 8px); max-width: min(220px, 40vw); }
  .native-scope-button span, .scope-button span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .page-description, main > ha-alert { display: block; margin-bottom: var(--ha-space-4, 16px); }
  .layout { display: grid; grid-template-columns: minmax(0, 1.32fr) minmax(290px, 1fr); align-items: start; gap: var(--ha-space-6, 24px); }
  .module-section, .module-card-content { min-width: 0; }
  .module-card-content { padding: var(--ha-space-4, 16px); display: grid; gap: var(--ha-space-3, 12px); }
  .module-state { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--ha-space-3, 12px); }
  .module-state > div { flex: 1 1 180px; }
  .module-state ha-select { min-width: 130px; }
  .section-title { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: var(--ha-space-3, 12px); }
  .native-mode-select { min-width: 140px; }
  .native-settings { gap: var(--ha-space-2, 8px); }
  .native-setting { display: block; width: 100%; min-width: 0; }
  .native-setting-content { display: flex; align-items: center; gap: var(--ha-space-1, 4px); width: 100%; min-width: 0; }
  .setting-input { flex: 1; min-width: 0; display: grid; gap: var(--ha-space-1, 4px); }
  .setting-tools { flex: none; display: flex; align-items: center; flex-direction: column; gap: 2px; }
  .input-line, .range-line { display: flex; align-items: center; gap: var(--ha-space-2, 8px); min-width: 0; }
  .input-line > :is(ha-input,input) { flex: 1; min-width: 0; }
  .native-color-choice { width: 50px; flex: none; display: block; min-width: 0; }
  .native-color-choice ha-input { width: 100%; }
  .native-setting :is(ha-input,ha-select,ha-selector,ha-slider) { width: 100%; min-width: 0; }
  .range-line output { flex: none; color: var(--secondary-text-color); white-space: nowrap; font-size: var(--ha-font-size-s, .86em); font-variant-numeric: tabular-nums; }
  .setting-scope { position: relative; }
  .setting-scope summary { display: grid; place-items: center; width: 36px; height: 32px; cursor: pointer; color: var(--secondary-text-color); }
  .setting-scope summary::-webkit-details-marker { display: none; }
  .setting-scope summary ha-icon { --mdc-icon-size: 18px; }
  .native-apply { position: absolute; inset-inline-end: 0; top: 100%; z-index: 8; min-width: 200px; background: var(--ha-card-background, var(--card-background-color)); padding: var(--ha-space-2, 8px); box-shadow: var(--ha-card-box-shadow); border-radius: var(--ha-card-border-radius); border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color)); }
  .dashboard-checks { display: grid; gap: var(--ha-space-1, 4px); }
  .actions, .seed-row, .special-add { display: flex; align-items: center; flex-wrap: wrap; gap: var(--ha-space-2, 8px); }
  .native-statusbar { display: flex; align-items: center; justify-content: space-between; gap: var(--ha-space-3, 12px); flex-wrap: wrap; padding: var(--ha-space-3, 12px) var(--ha-space-4, 16px); }
  .module-footer { margin-top: var(--ha-space-4, 16px); }
  .preview { display: grid; align-content: start; gap: var(--ha-space-4, 16px); position: sticky; top: var(--ha-space-4, 16px); }
  .preview .section-title { align-items: baseline; }
  .try, .native-links, .visual-live { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ha-space-2, 8px); }
  .try > ha-button { width: 100%; }
  .form-grid, .transfer-modules { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,156px),1fr)); gap: var(--ha-space-3, 12px); }
  .special-row { display: grid; gap: var(--ha-space-2, 8px); padding: var(--ha-space-3, 12px); overflow-wrap: anywhere; min-width: 0; }
  .special-add ha-input { flex: 1 1 180px; min-width: 0; }
  .native-transfer ha-selector, .special-row ha-input { width: 100%; min-width: 0; }
  .diag { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: var(--ha-space-2, 8px); margin: 0; overflow-wrap: anywhere; }
  .diag dt { font-weight: var(--ha-font-weight-medium, 500); }
  .diag dd { margin: 0; }
  .special-dialog { display: grid; gap: var(--ha-space-3, 12px); padding: var(--ha-space-4, 16px); min-width: 0; }
  .special-dialog .actions { justify-content: flex-end; }
  .color-editor { width: min(380px, 75vw); }
  .color-sample { height: 56px; border-radius: var(--ha-card-border-radius); overflow: hidden; background: repeating-conic-gradient(#aaa 0% 25%,#eee 0% 50%) 0 0/16px 16px; }
  .color-sample span { display: block; height: 100%; }
  .variable-swatch { display: inline-block; width: 24px; height: 24px; border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-sm, 4px); }

  /* Preview tiles: the native button still owns its visual interaction states. */
  .preset-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: var(--ha-space-2, 8px); }
  .shape-grid { grid-template-columns: repeat(3,minmax(0,1fr)); }
  .visual-catalog { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: var(--ha-space-2, 8px); }
  ha-button.preset { width: 100%; min-width: 0; display: block; }
  ha-button.preset::part(base) { display: block; width: 100%; height: auto; padding: 0; }
  ha-button.preset::part(label) { display: block; width: 100%; min-width: 0; white-space: normal; }
  ha-button.preset[data-selected="true"]::part(base) { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .preset-name { display: block; padding: var(--ha-space-2, 8px); font-size: var(--ha-font-size-s, .86em); overflow-wrap: anywhere; }
  ha-button.preset[data-selected="true"] .preset-name { color: var(--primary-color); }
  .palette-sample { display: flex; align-items: center; justify-content: center; height: 59px; padding-inline: 7px; background: var(--tile-surface); }
  .palette-sample i { width: 29px; max-width: 43%; aspect-ratio: 1; border-radius: 100%; border: 2px solid var(--tile-surface); background: var(--tile-ink); }
  .palette-sample i + i { margin-inline-start: -7px; background: var(--tile-accent); }
  .palette-sample i:last-child { background: var(--tile-card); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tile-ink) 20%, transparent); }
  .shape-sample { height: 63px; display: grid; place-items: center; background: var(--secondary-background-color); }
  .shape-sample span { width: min(61px, 72%); height: 44px; display: grid; align-content: center; justify-items: start; padding: 7px 9px; gap: 6px; border: 1px solid var(--divider-color); border-radius: var(--demo-card); background: var(--ha-card-background, var(--card-background-color)); }
  .shape-sample i { height: 3px; width: 69%; border-radius: 10px; background: var(--divider-color); }
  .shape-sample b { height: 11px; width: 71%; border-radius: var(--demo-button); background: var(--primary-color); opacity: .74; }
  .seed-row ha-input { max-width: 64px; }
  .visual-sample { display: block; width: 100%; max-height: 220px; }
  .visual-catalog .visual-sample { padding: 8px; background: var(--secondary-background-color); }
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
  .sample ha-icon { --mdc-icon-size: 13px; }
  .sample-rail { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 8px 3px; border-inline-end: 1px solid var(--sample-border); background: var(--sample-sidebar); }
  .sample-rail span, .sample-metric > span { display: grid; place-items: center; width: 25px; height: 26px; color: var(--sample-muted); }
  .sample .sample-current { border-radius: var(--sample-button); color: var(--sample-primary); background: color-mix(in srgb, var(--sample-primary) 13%, transparent); }
  .sample-user { margin-top: auto; }
  .sample-page { min-width: 0; background: var(--sample-page) center/cover; }
  .sample-header { display: flex; align-items: center; gap: 6px; min-height: 35px; padding: 5px 8px; background: var(--sample-header); border-bottom: 1px solid var(--sample-border); white-space: nowrap; }
  .sample-header strong { font-weight: 660; }
  .sample-tab { display: inline-flex; align-items: center; gap: 4px; color: var(--sample-muted); font-size: .66rem; padding: 4px; }
  .sample-tab.pills { border-radius: 99px; background: color-mix(in srgb, var(--sample-primary) 15%, transparent); }
  .sample-tab.underline { box-shadow: 0 2px var(--sample-primary); }
  .sample-menu { margin-inline-start: auto; display: flex; }
  .sample-body { display: grid; gap: 10px; padding: 13px; }
  .sample-room { display: grid; color: var(--sample-muted); font-size: .64rem; }
  .sample-room strong { color: var(--sample-text); font-size: 1.1rem; font-weight: 710; letter-spacing: -.035em; }
  .sample-card { display: grid; gap: 7px; padding: 11px; background: var(--sample-card); border: 1px solid var(--sample-border); border-radius: var(--sample-radius); }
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
  .module-link span { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .native-fallback-header { display: flex; align-items: center; gap: 12px; padding: 8px; }
  .native-fallback-header h1 { flex: 1; font-size: var(--ha-font-size-xl, 1.25em); font-weight: var(--ha-font-weight-medium, 500); }
  .fallback-setting { display: grid; gap: 8px; grid-template-columns: minmax(0,1fr) minmax(0,1fr); }
  :is(button,input,select,textarea) { font: inherit; color: inherit; max-width: 100%; min-width: 0; }
  button { cursor: pointer; min-height: 40px; }
  button:disabled { cursor: default; }
  button.preset { width: 100%; padding: 0; overflow: hidden; }
  button.preset[aria-pressed="true"] { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  button.icon-button { min-width: 36px; min-height: 36px; padding: 0; }
  :is(input,select,textarea) { accent-color: var(--primary-color); }
  input:not([type="checkbox"]):not([type="color"]), select, textarea { width: 100%; }
  input[type="color"] { width: 100%; }
  textarea { resize: vertical; }
  :is(button,input,select,textarea,summary,a):focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  @media (max-width: 700px) {
    .layout { grid-template-columns: minmax(0,1fr); }
    .preview { position: static; }
    .sample-stage { width: min(100%,420px); }
    .module-card-content { padding: var(--ha-space-3,12px); }
    .fallback-setting { grid-template-columns: minmax(0,1fr); }
  }
  @media (max-width: 480px) {
    .native-scope-button span, .native-scope-button ha-icon[slot="end"], .scope-button span { display: none; }
    .preset-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  }
`;
