import { css } from "lit";

export const panelStyles = css`
  :host { display: block; min-height: 100%; min-width: 0; font: 14px/1.45 system-ui, sans-serif; }
  *, *::before, *::after { box-sizing: border-box; }
  .shell {
    --canvas: var(--primary-background-color);
    --paper: var(--ha-card-background, var(--card-background-color));
    --field: var(--secondary-background-color);
    --line: var(--divider-color);
    --ink: var(--primary-text-color);
    --muted: var(--secondary-text-color);
    --brand: var(--primary-color);
    --brand-hover: color-mix(in srgb, var(--primary-color) 85%, var(--primary-text-color));
    --on-brand: var(--text-primary-color, #fff);
    --tint: color-mix(in srgb, var(--primary-color) 13%, var(--paper));
    --outline: var(--primary-color);
    --shadow: var(--ha-card-box-shadow, 0 1px 3px #0001);
    background: var(--canvas);
    color: var(--ink);
    min-height: calc(100dvh - var(--mha-frame-y, 0px));
    color-scheme: light;
  }
  .shell[data-mode="dark"] { color-scheme: dark; }
  ha-top-app-bar-fixed { height: calc(100dvh - var(--mha-frame-y, 0px)); }
  h1[slot="title"] { font: inherit; letter-spacing: normal; }
  .native-home { max-width: 780px; }
  .native-library { display: grid; gap: 24px; }
  .category-title { font: inherit; font-weight: 500; color: var(--secondary-text-color); margin: 0 0 8px 16px; }
  .native-library ha-list-item-button { display: block; }
  .native-library ha-list-item-button ha-icon[slot="start"] { color: var(--primary-color); }
  .native-library ha-list-item-button ha-icon[slot="end"] { color: var(--secondary-text-color); }
  .native-library ha-list-nav { display: block; }
  .native-list-fallback { display: grid; padding: 0; width: 100%; }
  .module-link { display: flex; align-items: center; gap: 16px; text-decoration: none; color: var(--primary-text-color); padding: 12px 16px; }
  .module-link span { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .native-scope-button { margin-inline-end: 8px; max-width: min(220px, 40vw); }
  .native-scope-button span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .native-fallback-header { display: flex; align-items: center; gap: 12px; padding: 8px; }
  .native-fallback-header h1 { flex: 1; }
  .page-description { color: var(--secondary-text-color); margin-bottom: 16px; }
  main > ha-alert { display: block; margin-bottom: 16px; }
  @media (max-width: 480px) { .native-scope-button span { display: none; } .native-scope-button ha-icon[slot="end"] { display: none; } }

  .scope-button[slot="actionItems"] { margin-inline-end: 12px; }
  button, select, input, textarea { font: inherit; color: inherit; min-width: 0; max-width: 100%; }
  button {
    display: inline-flex; justify-content: center; align-items: center; gap: 8px;
    min-height: 40px; padding: 7px 13px; border: 1px solid transparent; border-radius: 10px;
    background: transparent; cursor: pointer; font-weight: 600;
  }
  button:disabled { opacity: .58; cursor: default; }
  :is(button, input, select, textarea, summary, a):focus-visible { outline: 2px solid var(--outline); outline-offset: 2px; }
  button ha-icon { --mdc-icon-size: 18px; flex: none; }
  a { color: var(--brand); }
  small, .muted { font-size: .84rem; color: var(--muted); }
  .error { color: light-dark(#9b3042, #ffafbc); }
  .description { color: var(--muted); margin: 4px 0 0; max-width: 64ch; }
  label { font-weight: 560; }
  .primary { background: var(--brand); color: var(--on-brand); font-weight: 660; padding-inline: 17px; }
  .primary:hover:not(:disabled) { background: var(--brand-hover); }
  .secondary { background: var(--paper); border-color: var(--line); }
  .secondary:hover:not(:disabled), .text-button:hover:not(:disabled), .icon-button:hover:not(:disabled) { background: var(--tint); }
  .text-button { color: var(--brand); }
  .icon-button { width: 36px; min-height: 36px; padding: 0; color: var(--muted); }
  .top { background: var(--app-header-background-color, var(--paper)); border-bottom: 1px solid var(--line); }
  .masthead, nav, main { width: min(100%, 1230px); margin-inline: auto; padding-inline: clamp(18px, 3.5vw, 46px); }
  .masthead { min-height: 75px; display: flex; align-items: center; justify-content: space-between; gap: 14px; }
  .wordmark { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; }
  .brand-icon { display: grid; place-items: center; width: 37px; height: 37px; border-radius: 13px; background: var(--brand); color: var(--on-brand); flex: none; }
  .brand-icon ha-icon { --mdc-icon-size: 21px; }
  h1, h2, h3, p { margin: 0; }
  h1 { font-size: 1.06rem; font-weight: 710; letter-spacing: -.026em; }
  h2 { font-size: 1.2rem; font-weight: 690; letter-spacing: -.027em; line-height: 1.24; }
  ha-menu-button { display: none; margin-inline-start: -10px; color: var(--ink); }
  .shell[data-narrow] ha-menu-button { display: inline-flex; }
  .scope-button { border-radius: 100px; gap: 7px; min-width: 0; color: var(--muted); }
  .scope-button span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .scope-button ha-icon:last-child { --mdc-icon-size: 15px; }
  nav { display: flex; align-items: center; gap: 3px; overflow-x: auto; scrollbar-width: thin; }
  nav button { position: relative; flex: none; border: 0; border-radius: 9px 9px 0 0; min-height: 45px; padding-inline: 12px; color: var(--muted); }
  nav button:focus-visible { outline-offset: -3px; }
  nav button:hover:not(:disabled) { background: var(--field); color: var(--ink); }
  nav button[aria-current] { color: var(--ink); }
  nav button[aria-current]::after { content: ""; position: absolute; inset: auto 10px 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--brand); }
  nav button:nth-last-child(2) { margin-inline-start: auto; }
  main { padding-block: clamp(25px, 4vw, 47px) max(16px, var(--safe-area-inset-bottom, 0px)); }
  .intro { margin-block-end: clamp(19px, 3vw, 30px); }
  .intro p { color: var(--muted); font-size: .96rem; margin-block-start: 9px; }
  .module-library { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 16px; }
  .module-card { display: flex; flex-direction: column; align-items: stretch; text-align: start; justify-content: flex-start; gap: 9px; padding: 14px; background: var(--paper); border-color: var(--line); border-radius: 18px; }
  .module-card:hover { border-color: var(--brand); background: var(--tint); }
  .module-thumbnail { display: grid; place-items: center; min-height: 88px; border-radius: 12px; background: var(--field); color: var(--brand); }
  .module-thumbnail ha-icon { --mdc-icon-size: 42px; }
  .module-name { font-size: 1.15rem; letter-spacing: -.02em; }
  .module-card .description { font-weight: 400; flex: 1; }
  .module-card small { margin-block-start: 5px; font-weight: 500; }
  .variable-list { display: grid; gap: 10px; margin-block: 14px; }
  .variable-row { display: grid; gap: 5px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; overflow-wrap: anywhere; min-width: 0; }
  .variable-row strong, .variable-row small { display: block; }
  .variable-row input { width: 100%; }
  .variable-swatch { display: inline-block; width: 24px; height: 24px; border: 1px solid var(--line); border-radius: 6px; }
  .transfer-modules { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 9px; margin-block: 14px; }
  .transfer-modules label { display: flex; align-items: center; gap: 8px; }
  .visual-catalog { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; margin-block: 14px; }
  .visual-sample { display: block; width: 100%; max-height: 220px; }
  .visual-catalog .visual-sample { padding: 8px; background: var(--field); }
  .visual-live { display: grid; gap: 8px; }
  .visual-live strong { font-size: 1.8rem; }
  .visual-live input { width: 100%; }
  .banner { background: var(--tint); border-radius: 12px; padding: 12px 15px; margin-bottom: 16px; }
  .layout { display: grid; grid-template-columns: minmax(0, 1.32fr) minmax(290px, 1fr); align-items: start; gap: clamp(16px, 2.5vw, 28px); }
  .settings-column { display: grid; gap: 15px; min-width: 0; }
  .surface { min-width: 0; border: 1px solid var(--line); border-radius: 20px; background: var(--paper); padding: clamp(15px, 2.4vw, 26px); box-shadow: var(--shadow); }
  .section-title { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 17px; }
  .segmented { display: inline-flex; max-width: 100%; padding: 3px; align-items: center; border: 1px solid var(--line); border-radius: 100px; background: var(--field); }
  .segmented button { font-size: .81rem; white-space: nowrap; min-height: 33px; padding: 3px 10px; border-radius: 100px; color: var(--muted); }
  .segmented button[aria-pressed="true"] { color: var(--ink); background: var(--paper); border-color: var(--brand); box-shadow: 0 1px 2px #0001; }
  .preset-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: clamp(6px, 1vw, 12px); }
  .shape-grid { grid-template-columns: repeat(3,minmax(0,1fr)); }
  .preset { display: grid; justify-items: stretch; justify-content: stretch; gap: 0; padding: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 13px; background: var(--paper); text-align: start; }
  .preset:hover { border-color: var(--brand); }
  .preset[aria-pressed="true"] { border-color: var(--brand); box-shadow: 0 0 0 1px var(--brand); }
  .preset-name { display: flex; justify-content: space-between; align-items: center; gap: 3px; padding: 9px; font-size: .86rem; line-height: 1.2; }
  .preset[aria-pressed="true"] .preset-name { color: var(--brand); background: var(--tint); }
  .preset[aria-pressed="true"] .preset-name::after { content: ""; width: 8px; height: 5px; flex: none; border-left: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: translateY(-1px) rotate(-45deg); }
  .palette-sample {
    display: flex; align-items: center; justify-content: center; height: 59px; padding-inline: 7px;
    background: var(--tile-surface); box-shadow: inset 0 -1px color-mix(in srgb, var(--tile-ink) 12%, transparent);
  }
  .palette-sample i { width: 29px; max-width: 43%; aspect-ratio: 1; border-radius: 100%; border: 2px solid var(--tile-surface); background: var(--tile-ink); }
  .palette-sample i + i { margin-inline-start: -7px; background: var(--tile-accent); }
  .palette-sample i:last-child { background: var(--tile-card); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tile-ink) 20%, transparent); }
  .shape-sample { height: 63px; display: grid; place-items: center; background: var(--field); border-bottom: 1px solid var(--line); }
  .shape-sample span { width: min(61px, 72%); height: 44px; display: grid; align-content: center; justify-items: start; padding: 7px 9px; gap: 6px; border: 1px solid var(--line); border-radius: var(--demo-card); background: var(--paper); }
  .shape-sample i { height: 3px; width: 69%; border-radius: 10px; background: var(--line); }
  .shape-sample b { height: 11px; width: 71%; border-radius: var(--demo-button); background: var(--brand); opacity: .74; }
  .subsection { margin-top: 12px; }
  .subsection summary, .tuning summary { cursor: pointer; font-weight: 620; }
  .subsection summary { color: var(--ink); width: fit-content; padding-block: 8px; }
  .tuning-stack { padding-block: 3px; }
  .tuning { border-top: 1px solid var(--line); }
  .tuning:has([id="sidebar.floating"]) {
    --muted: color-mix(in srgb, var(--ink) 75%, var(--secondary-text-color));
  }
  .tuning:first-child { border: 0; }
  .tuning > summary { display: flex; align-items: center; justify-content: space-between; min-height: 51px; padding-block: 8px; border-radius: 4px; }
  .tuning > summary::-webkit-details-marker { display: none; }
  .tuning > summary::after { content: ""; width: 8px; height: 8px; margin-inline-end: 3px; border: solid var(--muted); border-width: 0 2px 2px 0; transform: rotate(45deg); }
  .tuning[open] > summary::after { transform: rotate(225deg) translate(-2px,-2px); }
  .group-reset { padding-inline: 0; min-height: 34px; font-size: .84rem; }
  .seed-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-block: 5px; }
  .preview { display: grid; align-content: start; gap: 16px; position: sticky; top: 16px; }
  .preview .section-title { margin: 0; align-items: baseline; }
  .try { display: grid; grid-template-columns: minmax(0, 1fr); gap: 7px; }
  .try label { font-size: .85rem; }
  .try select { width: 100%; }
  .try button { justify-content: space-between; }
  .native-links { display: grid; grid-template-columns: minmax(0,1fr); gap: 7px; }
  input:not([type="checkbox"]), select, textarea {
    min-height: 40px; border: 1px solid var(--line); border-radius: 9px; padding: 7px 9px; background: var(--field);
  }
  select { padding-inline-end: 6px; }
  textarea { width: 100%; resize: vertical; }
  input[type="color"] { width: 38px; flex: none; padding: 3px 4px; min-height: 35px; cursor: pointer; }
  .color-choice { position: relative; flex: none; width: 38px; }
  .color-choice.unresolved { border: 1px solid var(--line); border-radius: 9px; background: var(--field); }
  .color-choice.unresolved input { opacity: 0; }
  .color-choice.unresolved > span { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
  .color-choice.unresolved:focus-within { outline: 2px solid var(--outline); outline-offset: 2px; }
  input[type="color"]::-webkit-color-swatch, input[type="color"]::-moz-color-swatch { border: 1px solid var(--line); border-radius: 4px; }
  input[type="checkbox"] { accent-color: var(--brand); }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,156px),1fr)); gap: 12px; margin-block: 16px; }
  .form-grid label { display: grid; gap: 6px; }
  .setting { display: grid; align-items: center; grid-template-columns: minmax(112px,1.1fr) minmax(84px,1fr) 38px; border-top: 1px solid var(--line); gap: 9px; padding-block: 10px; }
  h2 + .setting { margin-top: 12px; }
  .setting-name, .setting-input { display: grid; min-width: 0; gap: 3px; }
  .setting-input select { width: 100%; }
  .setting-name small { font-size: .8rem; }
  .setting-tools { display: flex; align-items: flex-end; flex-direction: column; min-height: 33px; }
  .input-line { display: flex; align-items: center; gap: 5px; }
  .input-line input:not([type="color"]) { flex: 1; width: 100%; }
  .range-line { display: flex; align-items: center; gap: 7px; }
  .range-line input[type="range"] {
    width: 100%; flex: 1; accent-color: var(--brand); border: 0; padding: 0; background: transparent;
  }
  .range-line output { flex: none; color: var(--muted); white-space: nowrap; font-size: .82rem; font-variant-numeric: tabular-nums; }
  .toggle-row { grid-template-columns: minmax(0,1fr) 43px 38px; }
  .switch {
    appearance: none; position: relative; display: inline-block; align-self: center;
    width: 41px; height: 25px; border: 1px solid var(--line); border-radius: 99px; margin: 0;
    background: var(--field); cursor: pointer; transition: background .15s ease;
  }
  .switch::after {
    content: ""; position: absolute; inset: 3px auto 3px 3px; width: 17px; border-radius: 100%;
    background: var(--muted); transition: translate .15s ease;
  }
  .switch:checked { background: var(--brand); border-color: var(--brand); }
  .switch:checked::after { background: var(--on-brand); translate: 16px 0; }
  .setting-scope { position: relative; }
  .setting-scope summary { display: grid; place-items: center; width: 36px; height: 32px; cursor: pointer; color: var(--muted); border-radius: 8px; }
  .setting-scope summary:hover, .setting-scope[open] summary { background: var(--tint); }
  .setting-scope summary::-webkit-details-marker { display: none; }
  .setting-scope summary ha-icon { --mdc-icon-size: 16px; }
  .apply { position: absolute; z-index: 2; right: 100%; top: 0; min-width: 9.5rem; box-shadow: var(--shadow); }
  .setting .check { display: flex; align-items: center; gap: 6px; }
  .dashboard-checks { display: grid; gap: 3px; }
  .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
  .wide > .actions { margin-top: 12px; }
  .wide > .actions button, .statusbar .actions button:not(.primary) { border-color: var(--line); }
  .statusbar {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
    position: sticky; z-index: 3; bottom: max(9px, var(--safe-area-inset-bottom, 0px)); margin-top: 17px;
    min-height: 61px; padding: 9px 12px 9px 16px; border-radius: 16px;
    border: 1px solid var(--line); background: var(--paper); box-shadow: 0 6px 24px #0001;
  }
  .statusbar [role="status"] { color: var(--muted); font-size: .85rem; }
  .sample-stage {
    background: color-mix(in srgb, var(--sample-surface) 86%, var(--sample-text));
    border-radius: 15px; border: 1px solid var(--line);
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
  .diag { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; }
  .diag dt { font-weight: 600; }
  .diag dd { margin: 0; overflow-wrap: anywhere; }

  @media (max-width: 1020px) {
    .masthead, nav, main { padding-inline: clamp(14px, 3vw, 28px); }
    .surface { padding-inline: clamp(14px, 2.2vw, 21px); }
  }
  @media (max-width: 900px) {
    ha-menu-button { display: inline-flex; }
    nav button { padding-inline: 9px; }
    nav button:nth-last-child(2) { margin-inline-start: 0; }
  }
  @media (max-width: 700px) {
    .layout { grid-template-columns: 1fr; }
    .preview { position: static; }
    .sample-stage { width: min(100%, 420px); }
    .masthead { min-height: 63px; gap: 7px; }
    nav button { gap: 5px; }
    nav button ha-icon { --mdc-icon-size: 16px; }
  }
  @media (max-width: 480px) {
    .wordmark { gap: 7px; }
    .brand-icon { width: 29px; height: 29px; border-radius: 9px; }
    .brand-icon ha-icon { --mdc-icon-size: 17px; }
    .scope-button { width: 40px; padding: 0; flex: none; }
    .scope-button span, .scope-button ha-icon:last-child { display: none; }
    .setting { grid-template-columns: minmax(92px, 1fr) minmax(73px, 1fr) 34px; gap: 5px; }
    .toggle-row { grid-template-columns: minmax(0,1fr) 41px 34px; }
    .preset-name { padding-inline: 6px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .switch, .switch::after { transition: none; }
  }

  /* Native module composition: only layout, not a second control theme. */
  .module-section,.module-card-content,.native-settings { min-width:0; }
  .module-card-content { padding:16px; display:grid; gap:12px; }
  .native-setting { display:block; width:100%; min-width:0; }
  .native-setting-content { display:flex; align-items:center; gap:4px; width:100%; min-width:0; }
  .native-setting .setting-input { flex:1; min-width:0; display:grid; gap:3px; }
  .native-setting .setting-tools { flex:none; display:flex; align-items:center; gap:2px; }
  .native-setting .input-line { display:flex; align-items:center; gap:6px; }
  .native-setting .input-line > ha-input { flex:1; min-width:0; }
  .native-color-choice { width:50px; flex:none; display:block; min-width:0; }
  .native-color-choice ha-input { width:100%; }
  .native-setting ha-input,.native-setting ha-select,.native-setting ha-selector,.native-setting ha-slider { width:100%; min-width:0; }
  .native-setting .setting-scope { position:relative; }
  .native-apply { position:absolute; right:0; top:100%; z-index:8; min-width:200px; background:var(--paper); padding:8px; box-shadow:var(--shadow); }
  .native-settings { display:grid; gap:8px; }
  .fallback-setting { display:grid; gap:8px; grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
  .native-mode-select { min-width:140px; }
  .native-statusbar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:12px 16px; }
  .module-footer { margin-top:16px; }
  .module-state ha-select { min-width:130px; }
  ha-button.preset { width:100%; min-width:0; display:block; border:0; background:transparent; box-shadow:none; }
  ha-button.preset::part(base) { display:block; width:100%; height:auto; padding:0; }
  ha-button.preset::part(label) { display:block; width:100%; min-width:0; }
  ha-button.preset[data-selected="true"]::part(base) { outline:2px solid var(--primary-color); outline-offset:-2px; }
  ha-button.preset[data-selected="true"] .preset-name { color:var(--primary-color); }
  .try > ha-button { width:100%; }
  .seed-row ha-input { max-width:64px; }
  @media (max-width:600px) {
    .native-setting-content { width:100%; }
    .module-card-content { padding:12px; }
    .native-statusbar { align-items:stretch; }
    .fallback-setting { grid-template-columns:1fr; }
  }

  .special-dialog { display:grid; gap:12px; padding:16px; min-width:0; }
  .special-dialog .actions { justify-content:flex-end; }
  .color-editor { width:min(380px,75vw); }
  .color-sample { height:56px; border-radius:var(--ha-card-border-radius,12px); overflow:hidden; background:repeating-conic-gradient(#aaa 0% 25%,#eee 0% 50%) 0 0/16px 16px; }
  .color-sample span { display:block; height:100%; }
  .special-row { display:grid; gap:6px; padding:12px; overflow-wrap:anywhere; min-width:0; }
  .special-add { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  .special-add ha-input { flex:1 1 180px; min-width:0; }
  .native-transfer ha-selector { width:100%; min-width:0; }
  .special-row ha-input { width:100%; }
  .diag { overflow-wrap:anywhere; }
`;
