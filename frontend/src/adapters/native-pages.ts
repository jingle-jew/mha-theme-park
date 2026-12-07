import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

const panel = `
  :host {
    --mha-records-surface: var(--ha-card-background, var(--card-background-color, var(--primary-background-color)));
    --mha-records-line: color-mix(in srgb, var(--divider-color) 70%, transparent);
    --mha-records-radius: var(--ha-card-border-radius, 18px);
    --mha-records-accent: var(--primary-color);
    --mha-records-shadow: 0 2px 8px color-mix(in srgb, var(--primary-text-color) 5%, transparent);
    --ha-filter-pane-width: 290px;
  }
  .page-title { font-weight: 650; letter-spacing: -.025em; }
  .main { gap: clamp(12px, 2vw, 24px); }
  .content { padding: 10px clamp(12px, 2.4vw, 30px) 0; }
  .toolbar {
    height: 58px;
    gap: 12px;
    background: var(--mha-records-surface);
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    box-shadow: var(--mha-records-shadow);
  }
  ha-filter-pane:not([narrow]) {
    margin-block-end: 16px;
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    background: var(--mha-records-surface);
    box-shadow: var(--mha-records-shadow);
  }
  :host([narrow]) .content { padding: 6px 10px 0; }
  :host([narrow]) .toolbar { padding-inline: 10px; }
`;

const history = `
  .results, :host([narrow]) .results {
    padding-inline: 1px;
    padding-block-start: 14px;
  }
  ha-card.zoom-bar { --ha-card-border-radius: 100px; }
`;

const chartGroups = `
  :host .entry-container.line, :host .entry-container.timeline {
    box-sizing: border-box;
    padding: 14px clamp(10px, 2vw, 22px);
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    background: var(--mha-records-surface);
    box-shadow: var(--mha-records-shadow);
  }
  :host([virtualize]) .entry-container:is(.line, .timeline) { padding-inline: clamp(10px, 2vw, 22px); }
  :host .entry-container.timeline:first-child { margin-top: 0; }
  :host .entry-container:not(:first-child), :host .entry-container.timeline:not(:first-child) {
    margin-top: 12px;
    border-top-width: 1px;
  }
`;

const activity = `
  ha-logbook { margin-block-start: 14px; --logbook-horizontal-padding: clamp(4px, 1.75vw, 18px); }
`;

const activityFeed = `
  .date {
    margin-block: 14px 6px;
    color: var(--primary-text-color);
    font-size: var(--ha-font-size-m, 14px);
    font-weight: 650;
  }
  .floating-date {
    background-color: var(--primary-background-color) !important;
    border-radius: 0 0 var(--mha-records-radius) var(--mha-records-radius);
  }
`;

const activityEntry = `
  .entry.layout-timeline {
    grid-template-columns: clamp(54px, 8vw, 78px) 32px minmax(0, 1fr);
    column-gap: clamp(7px, 1vw, 14px);
    grid-auto-rows: minmax(73px, auto);
    border-radius: var(--mha-records-radius);
  }
  .entry.layout-timeline .body {
    padding: 10px 14px;
    margin-block: 4px;
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    background: var(--mha-records-surface);
    box-shadow: var(--mha-records-shadow);
  }
  .entry.layout-timeline.clickable:hover .body {
    background: color-mix(in srgb, var(--mha-records-surface) 94%, var(--mha-records-accent));
  }
  .time { font-variant-numeric: tabular-nums; }
  .primary { font-weight: 600; }
  @media (max-width: 480px) {
    .entry.layout-timeline .body { padding-inline: 10px; }
  }
`;

const accent = "var(--accent-color,var(--primary-color))";
const paneItems = (values: Values) => {
  const pill = typeof values["shape.buttons"] === "string" ? values["shape.buttons"] : "var(--ha-border-radius-pill,9999px)";
  return `
  :is(ha-list,ha-list-base)[slot="pane"] { padding:8px; box-sizing:border-box; }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button) {
    border-radius:${pill}; margin-block:3px; min-height:40px;
    color:var(--primary-text-color);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button):is(.selected,[selected],[checked],[aria-current=true],[aria-checked=true],[aria-selected=true]) {
    background:color-mix(in srgb,var(--primary-color) 15%,transparent);
    color:var(--primary-color); --icon-primary-color:var(--primary-color);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button):hover:not([disabled]) {
    background:color-mix(in srgb,var(--primary-color) 10%,transparent);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button)::part(base) { border-radius:${pill}; }
  :is(ha-list-item,ha-button)[slot="pane-footer"] {
    box-sizing:border-box; margin:8px; min-height:48px; border-radius:${pill};
    --ha-button-height:48px; --ha-button-border-radius:${pill};
    --ha-button-box-shadow:var(--ha-box-shadow-l);
  }
  ha-list-item[slot="pane-footer"], ha-button[slot="pane-footer"]::part(base) {
    background:var(--primary-color);
    color:var(--text-primary-color);
    font-size:var(--ha-font-size-l); box-shadow:var(--ha-box-shadow-l);
  }
  ha-list-item[slot="pane-footer"] ha-svg-icon { color:inherit; }
  ha-list-item[slot="pane-footer"]:hover { background:var(--ha-color-fill-primary-loud-hover,var(--primary-color)); }
  ha-list-item[slot="pane-footer"]:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
`;
};

const navigationIcons = `
  ha-list-item-button > [slot="start"].icon-background {
    background-color:color-mix(in srgb,${accent} 18%,transparent)!important;
    color:${accent}!important;
  }
  ha-list-item-button > [slot="start"] :is(ha-svg-icon,ha-icon),
  ha-list-item-button > :is(ha-svg-icon,ha-icon)[slot="start"] { color:${accent}!important; }
`;
const navigationMotion = `
  @media (hover:hover) and (prefers-reduced-motion:no-preference) {
    ha-list-item-button > :is([slot="start"],[slot="headline"],[slot="supporting-text"]) { transition:transform .16s ease; }
    ha-list-item-button:hover > :is([slot="start"],[slot="headline"],[slot="supporting-text"]) { transform:translateX(3px); }
    ha-list-item-button:dir(rtl):hover > :is([slot="start"],[slot="headline"],[slot="supporting-text"]) { transform:translateX(-3px); }
  }
`;

export function nativePageRules(root: ShadowRoot, values: Values): string {
  const { host } = root;
  const icons = values["native.settingsIcons"] === true;
  const palette = typeof values["palette.accent"] === "string" || typeof values["palette.primary"] === "string";
  switch (host.localName) {
    case "ha-config-navigation-list":
    case "ha-config-info":
      return icons ? navigationIcons + navigationMotion : "";
    case "ha-media-player-browse":
      return (icons || palette) && acrossShadow(host, "ha-panel-media-browser") ? `
        .children ha-card :is(.icon,.folder) { color:${accent}!important; }
      ` : "";
    case "ha-media-browser-thumbnail":
      return (icons || palette) && acrossShadow(host, "ha-panel-media-browser") ? `
        .image.brand { background-color:color-mix(in srgb,${accent} 10%,transparent); border-radius:var(--ha-card-border-radius,12px); }
        :is(ha-icon,ha-svg-icon) { color:${accent}!important; }
      ` : "";
    case "ha-config-repairs":
    case "ha-config-section-updates":
    case "ha-config-updates":
      return icons ? navigationIcons + `
        :is(ha-list-item-button,ha-dropdown-item) :is(ha-icon,ha-svg-icon)[slot="icon"]:not(.warning) { color:${accent}; }
        ha-list-item-button > img[slot="start"] { border-radius:var(--ha-border-radius-md,8px); background:color-mix(in srgb,${accent} 12%,transparent); }
      ` : "";
    case "ha-panel-todo":
      return values["native.todo"] === true ? paneItems(values) : "";
    case "ha-panel-calendar":
      return values["native.todo"] === true ? paneItems(values) + `
        ha-full-calendar { --calendar-border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg)); --calendar-border-width:1px; }
      ` : "";
    case "ha-two-pane-top-app-bar-fixed":
      return values["native.todo"] === true && acrossShadow(host, "ha-panel-todo,ha-panel-calendar") ? `
        #title, .pane { border-inline-end:0!important; border-right:0!important; }
        .pane .footer { border:0!important; }
      ` : "";
    case "hui-todo-list-card":
      return values["native.todo"] === true && acrossShadow(host, "ha-panel-todo") ? `
        .divider { display:none!important; }
      ` : "";
    case "ha-panel-history":
      return values["native.history"] === true ? panel + history : "";
    case "state-history-charts":
      return values["native.history"] === true && acrossShadow(host, "ha-panel-history") ? chartGroups : "";
    case "ha-panel-logbook":
      return values["native.activity"] === true ? panel + activity : "";
    case "ha-logbook-renderer":
      return values["native.activity"] === true && acrossShadow(host, "ha-panel-logbook") ? activityFeed : "";
    case "ha-logbook-entry":
      return values["native.activity"] === true && acrossShadow(host, "ha-panel-logbook") ? activityEntry : "";
    default:
      return "";
  }
}
