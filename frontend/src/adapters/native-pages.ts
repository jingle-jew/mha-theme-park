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

export function nativePageRules(root: ShadowRoot, values: Values): string {
  const { host } = root;
  switch (host.localName) {
    case "ha-config-navigation-list":
      return values["native.settingsIcons"] === true && acrossShadow(host, "ha-config-dashboard") ? `
        .icon-background {
          background-color: color-mix(in srgb, var(--accent-color, var(--primary-color)) 35%, transparent) !important;
          color: var(--accent-color, var(--primary-color)) !important;
        }
      ` : "";
    case "ha-panel-todo":
      return values["native.todo"] === true ? `
        ha-list-base[slot="pane"] { padding-inline: 4px; box-sizing: border-box; }
        ha-list-item-button {
          border-radius: var(--ha-border-radius-pill, 9999px);
        }
        ha-list-item-button::part(base) {
          border-radius: var(--ha-border-radius-pill, 9999px);
        }
        ha-button[slot="pane-footer"] {
          --ha-button-height: 48px;
          --ha-button-border-radius: var(--ha-border-radius-pill, 999px);
          --ha-button-box-shadow: var(--ha-box-shadow-l);
        }
        ha-button[slot="pane-footer"]::part(base) {
          background: var(--primary-color);
          color: var(--text-primary-color);
          font-size: var(--ha-font-size-l);
        }
      ` : "";
    case "ha-two-pane-top-app-bar-fixed":
      return values["native.todo"] === true && acrossShadow(host, "ha-panel-todo") ? `
        #title, .pane { border-inline-end: 0 !important; border-right: 0 !important; }
        .pane .footer { border: 0 !important; }
      ` : "";
    case "hui-todo-list-card":
      return values["native.todo"] === true && acrossShadow(host, "ha-panel-todo") ? `
        .divider { display: none !important; }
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
