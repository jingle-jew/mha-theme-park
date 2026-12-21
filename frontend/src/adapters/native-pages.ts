import { calendarColors } from "../calendar-colors";
import type { HassElement } from "../ha";
import type { Values } from "../registry";
import { headerTextOn } from "./header";
import { acrossShadow } from "./shadow";

const panel = `
  :host {
    --mha-records-surface: var(--ha-card-background, var(--card-background-color, var(--primary-background-color)));
    --mha-records-line: color-mix(in srgb, var(--divider-color) 70%, transparent);
    --mha-records-radius: var(--ha-card-border-radius, 18px);
    --mha-records-accent: var(--primary-color);
    --mha-records-shadow: 0 2px 8px color-mix(in srgb, var(--primary-text-color) 5%, transparent);
    --ha-filter-pane-width: 290px;
    --mha-records-height: max(0px, calc(100dvh - var(--mha-frame-y, 0px)));
    display: block;
    box-sizing: border-box;
    height: var(--mha-records-height) !important;
    max-height: var(--mha-records-height) !important;
    min-height: 0;
    overflow: clip !important;
    overscroll-behavior: none;
  }
  /* The app bar's default slot already excludes the header and safe
     areas. Use that available height, not a second viewport calculation
     (which ignores the floating frame and produces an outer scrollbar). */
  ha-top-app-bar-fixed { height: var(--mha-records-height) !important; max-height: var(--mha-records-height) !important; overflow: clip !important; }
  .content {
    height: 100% !important; max-height: 100%; min-height: 0; box-sizing: border-box;
    padding: 10px clamp(12px, 2.4vw, 30px) 14px;
    overflow: clip;
  }
  .main { flex: 1 1 0; min-height: 0; gap: clamp(12px, 2vw, 24px); }
  .content-column { min-height: 0; min-width: 0; overflow: clip; }
  .toolbar {
    height: 58px;
    gap: 12px;
    background: var(--mha-records-surface);
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    box-shadow: var(--mha-records-shadow);
  }
  ha-top-app-bar-fixed[data-mha-records-period] > .toolbar[data-mha-period-toolbar] {
    display:flex; flex:none; width:auto; max-width:100%; height:auto;
    padding:0; gap:8px; background:none; border:0; box-shadow:none;
    overflow:visible; color:inherit;
  }
  ha-top-app-bar-fixed[data-mha-records-period] .results { padding-block-start:0; }
  ha-top-app-bar-fixed[data-mha-records-period] ha-logbook { margin-block-start:0; }
  ha-filter-pane:not([narrow]) {
    align-self: stretch; min-height: 0; margin-block: 0;
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    background: var(--mha-records-surface);
    box-shadow: var(--mha-records-shadow);
  }
  /* Keep native filter bindings and the narrow drawer intact. */
  :host(:not([narrow])) .main > ha-filter-pane:not([narrow]) {
    order: 1;
    margin-inline: 0;
  }
  .main:has(> ha-filter-pane[data-mha-sources-floating]) { position:relative; }
  .main > ha-filter-pane[data-mha-sources-floating]:not([narrow]) {
    position:absolute; z-index:3; top:0; left:var(--mha-sources-left,0px);
    width:min(400px,100%); height:auto; max-height:100%; align-self:auto;
    border-radius:var(--ha-card-border-radius,18px);
    box-shadow:var(--ha-box-shadow-l,0 8px 24px #0003);
    backdrop-filter:var(--mha-sources-blur,none);
    -webkit-backdrop-filter:var(--mha-sources-blur,none);
    animation:mha-sources-enter var(--ha-animation-duration-normal,180ms) ease-out;
  }
  @keyframes mha-sources-enter { from { opacity:0; translate:0 -4px; } to { opacity:1; translate:0 0; } }
  @media (prefers-reduced-motion:reduce) { ha-filter-pane[data-mha-sources-floating] { animation:none; } }
  :host([narrow]) .content { padding: 6px 10px 10px; }
  :host([narrow]) .toolbar { padding-inline: 10px; }
`;

function recordsPopoverBlur(values:Values):string {
  const blur=values["cards.blur"];
  return typeof blur==="string" && /^\d+(?:\.\d+)?px$/.test(blur) && parseFloat(blur)>0
    ? `:host { --mha-sources-blur:blur(${blur}); }` : "";
}

const history = `
  .results, :host([narrow]) .results {
    min-height: 0; overscroll-behavior-y: contain;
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
  ha-logbook { flex: 1 1 0; height: 0; min-height: 0; margin-block-start: 14px; --logbook-horizontal-padding: clamp(4px, 1.75vw, 18px); }
`;

const activityFeed = (surface: string) => `
  :host([virtualize]) lit-virtualizer { overscroll-behavior-y: contain; }
  .date {
    margin-block: 14px 6px;
    color: var(--primary-text-color);
    font-size: var(--ha-font-size-m, 14px);
    font-weight: 650;
  }
  .floating-date {
    box-sizing: border-box;
    background-color: var(--mha-records-surface);
    border: 1px solid var(--mha-records-line);
    border-radius: var(--mha-records-radius);
    box-shadow: var(--mha-records-shadow);
    ${surface}
  }
`;

const activityEntry = (surface: string) => `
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
    ${surface}
  }
  .entry.layout-timeline.clickable:hover .body {
    background-image: linear-gradient(color-mix(in srgb, var(--mha-records-accent) 6%, transparent) 0 100%);
  }
  .time { font-variant-numeric: tabular-nums; }
  .primary { font-weight: 600; }
  @media (max-width: 480px) {
    .entry.layout-timeline .body { padding-inline: 10px; }
  }
`;

const accent = "var(--accent-color,var(--primary-color))";
const calendarRow = ':is([slot="pane"] > ha-list-item-option, ha-dropdown:is([slot="title"],[data-mha-drawer]) > ha-dropdown-item[type="checkbox"])';
const paneItems = (values: Values) => {
  const pill = typeof values["shape.buttons"] === "string" ? values["shape.buttons"] : "var(--ha-border-radius-pill,9999px)";
  return `
  :is(ha-list,ha-list-base,ha-list-selectable)[slot="pane"] { padding:8px; box-sizing:border-box; }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button,ha-list-item-option),
  :host(ha-panel-calendar) ${calendarRow} {
    border-radius:${pill}; margin-block:3px; min-height:40px;
    color:var(--primary-text-color);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button,ha-list-item-option):is(.selected,[selected],[checked],[aria-current=true],[aria-checked=true],[aria-selected=true]) {
    background:color-mix(in srgb,var(--primary-color) 15%,transparent);
    color:var(--primary-color); --icon-primary-color:var(--primary-color);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button,ha-list-item-option):hover:not([disabled]) {
    background:color-mix(in srgb,var(--primary-color) 10%,transparent);
  }
  [slot="pane"] :is(ha-dropdown-item,ha-list-item-button,ha-list-item-option)::part(base) { border-radius:${pill}; }
  :host(ha-panel-calendar) ${calendarRow} {
    color:var(--secondary-text-color);
    background:transparent;
  }
  :host(ha-panel-calendar) ${calendarRow}:hover:not([disabled]) {
    background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);
  }
  :host(ha-panel-calendar) ${calendarRow}:is([aria-selected=false],[aria-checked=false]) {
    color:color-mix(in srgb,var(--primary-text-color) 65%,transparent);
    font-weight:var(--ha-font-weight-normal,400);
  }
  :host(ha-panel-calendar) ${calendarRow}:is([aria-selected=false],[aria-checked=false]) ha-state-icon {
    filter:grayscale(1); opacity:.45;
  }
  :host(ha-panel-calendar) ${calendarRow}:is([selected],[checked],[aria-selected=true],[aria-checked=true]) {
    background:color-mix(in srgb,var(--mha-calendar-color,var(--primary-color)) 15%,transparent);
    color:var(--mha-calendar-color,var(--primary-color));
    font-weight:var(--ha-font-weight-medium,500);
  }
  :host(ha-panel-calendar) ${calendarRow}::part(checkbox),
  :host(ha-panel-calendar) ${calendarRow}::part(checkmark) {
    display:none!important;
  }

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
function calendarRules(panel: ShadowRoot, values: Values, events = false): string {
  const colors = new Map(calendarColors((panel.host as HassElement).hass,values)
    .map(({id,override,inherited})=>[id,override ?? inherited]));
  if (events) return [...colors].map(([id,color])=>color ? `
    #calendar .mha-${id.replace(".","-")} {
      --fc-event-color:${color}!important;
      --fc-event-contrast-color:${headerTextOn(color) ?? "var(--primary-text-color)"}!important;
    }` : "").join("\n");
  return [...panel.querySelectorAll<HTMLElement & {value?:string}>(calendarRow)].map((row,index)=>{
    const color = colors.get(row.value ?? "");
    const native = row.querySelector<HTMLElement>("ha-state-icon")?.style.getPropertyValue("--icon-primary-color").trim();
    const paint = color ?? native;
    if (!paint || /[;{}]/.test(paint) || !CSS.supports("color",paint)) return "";
    // View shortcuts and actions share the dropdown item tag with filters.
    const selector = calendarRow + (row.localName === "ha-dropdown-item"
      ? `:nth-child(${index + 1} of ha-dropdown-item[type="checkbox"])`
      : `:nth-of-type(${index + 1})`);
    return (values["native.calendar"]===true ? `${selector} { --mha-calendar-color:${paint}; }` : "") +
      (color ? `${selector} ha-state-icon { --icon-primary-color:${color}!important; }` : "");
  }).join("\n");
}

/** A separate backing surface preserves every native/custom button paint,
 * including alpha, outline, hover and focus, without changing normal buttons.
 * The card surface blur is the existing shared surface treatment; no new
 * preference is necessary. */
export function nativeFabSelector(root: ShadowRoot): string {
  const host = root.host;
  if (host.localName === "ha-panel-calendar") return 'ha-button[slot="pane-footer"]';
  if (host.localName === "ha-panel-todo") return ':is(ha-button[slot="pane-footer"],ha-button.fab)';
  if (host.localName === "ha-full-calendar" && acrossShadow(host, "ha-panel-calendar")) return 'ha-button[slot="fab"]';
  return "";
}

export function nativeFabRules(root: ShadowRoot, values: Values): string {
  const host = root.host;
  const calendar = host.localName === "ha-panel-calendar" ||
    (host.localName === "ha-full-calendar" && !!acrossShadow(host, "ha-panel-calendar"));
  const todo = host.localName === "ha-panel-todo";
  if (!calendar && !todo) return "";
  const styled = values[calendar ? "native.calendar" : "native.todo"] === true ||
    (typeof values["buttons.button"] === "string" && values["buttons.button"] !== "native") ||
    ["buttons.inactive", "buttons.active", "buttons.hover", "palette.primary"].some(key => typeof values[key] === "string");
  if (!styled) return "";
  const selector = nativeFabSelector(root);
  const blur = typeof values["cards.blur"] === "string" ? values["cards.blur"] : "0px";
  if (parseFloat(blur) > 0) return `
    ${selector}::part(base) {
      backdrop-filter:blur(${blur})!important;
      -webkit-backdrop-filter:blur(${blur})!important;
    }
  `;
  // Canvas is opaque even when the user has made the page/card color
  // transparent. The native base still draws its own foreground tint.
  return `
    ${selector} {
      background-color:Canvas!important;
      background-image:linear-gradient(var(--primary-background-color,transparent),var(--primary-background-color,transparent))!important;
      border-radius:var(--ha-button-border-radius,var(--ha-border-radius-pill,9999px))!important;
      background-clip:padding-box;
    }
  `;
}

// Home Assistant serves these monochrome source glyphs as brand PNGs.
// Only the known generic integrations are eligible; keep third-party logos
// and actual media thumbnails in their original colors.
const mediaGlyphDomains = new Set(["ai_task", "camera", "image", "image_upload", "media_source", "tts"]);
function mediaGlyphRules(root: ShadowRoot): string {
  const image = root.querySelector<HTMLElement>(".image.brand");
  if (!image) return "";
  const source = image.style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
  if (!source) return "";
  let url: URL;
  try { url = new URL(source, location.origin); } catch { return ""; }
  const domain = url.origin === location.origin
    ? /^\/api\/brands\/integration\/([^/]+)\/(?:dark_)?icon\.png$/.exec(url.pathname)?.[1]
    : url.origin === "https://brands.home-assistant.io"
      ? /^\/(?:_\/)?([^/]+)\/(?:dark_)?icon\.png$/.exec(url.pathname)?.[1] : undefined;
  if (!domain || !mediaGlyphDomains.has(domain)) return "";
  const style = image.getAttribute("style");
  if (!style) return "";
  const mask = `url(${JSON.stringify(url.href)})`;
  // Match the exact native image so a reused thumbnail can never recolor
  // a different source while its next set of styles is being resolved.
  return `
    .image.brand[style=${CSS.escape(style)}] {
      background-image:none!important;
      background-color:${accent}!important;
      -webkit-mask:${mask} center / 40% no-repeat;
      mask:${mask} center / 40% no-repeat;
    }
  `;
}

export function nativePageRules(root: ShadowRoot, values: Values, activitySurface = ""): string {
  const { host } = root;
  const icons = values["native.settingsIcons"] === true;
  const palette = typeof values["palette.accent"] === "string" || typeof values["palette.primary"] === "string";
  switch (host.localName) {
    case "ha-config-dashboard":
      // HA offsets the whole section, even when navigation is the first card.
      // With only collapsible alerts enabled, leave alert-free pages native.
      return ((values["native.settingsCards"] === true || values["native.collapsibleAlerts"] === true) ? `
        @media (max-width:600px) {
          :host ha-config-section${values["native.settingsCards"] === true ? "" : ":has(> .dashboard-alerts > ha-card.dashboard-alert-card)"} {
            padding-block-start:var(--ha-space-4,16px);
          }
        }
      ` : "") + (values["native.settingsCards"] === true ? `
        @media (max-width:600px) {
          :host ha-config-section { padding-inline:var(--ha-space-3,12px); }
          :host ha-card {
            width:100%; margin-inline:0; padding-inline:0;
            border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,12px));
            border-width:var(--ha-card-border-width,1px);
            box-shadow:var(--ha-card-box-shadow,none);
          }
        }
      ` : "");
    case "ha-config-navigation-list":
    case "ha-config-info":
      return icons ? navigationIcons : "";
    case "ha-media-player-browse":
      return (icons || palette) && acrossShadow(host, "ha-panel-media-browser") ? `
        .children ha-card :is(.icon,.folder) { color:${accent}!important; }
      ` : "";
    case "ha-media-browser-thumbnail":
      return (icons || palette) && acrossShadow(host, "ha-panel-media-browser") ? `
        :is(ha-icon,ha-svg-icon) { color:${accent}!important; }
        ${mediaGlyphRules(root)}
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
      return calendarRules(root, values) + (values["native.calendar"] === true ? paneItems(values) + `
        ha-dropdown[slot="title"] > ha-button[slot="trigger"]::part(base) { padding-inline:12px; }
        /* Share the panel's mobile state across both native shadow roots. */
        :host([mobile]) ha-two-pane-top-app-bar-fixed[data-mha-calendar-mobile] {
          container:mha-calendar-mobile / inline-size;
        }
        @container mha-calendar-mobile (width > 0px) {
          ha-icon-button[slot="actionItems"]:not([data-mha-owned]) { display:none; }
          [data-mha-owned="calendar-refresh"]:not(wa-divider + *) { border-top:1px solid var(--divider-color); }
          [data-mha-owned="calendar-title"][aria-live] {
            display:block; max-width:calc(100cqw - 136px); line-height:1.15;
            font-size:clamp(16px,5cqw,20px); white-space:normal; text-wrap:balance;
          }
          [data-mha-owned="calendar-today"] > span {
            position:relative; display:grid; place-items:end center; box-sizing:border-box;
            width:24px; height:23px; border:2px solid; border-radius:4px; margin-top:2px;
            font-size:13px; line-height:14px; font-weight:700;
            background:linear-gradient(currentColor,currentColor) 0 4px/100% 2px no-repeat;
          }
          [data-mha-owned="calendar-today"] > span::before,
          [data-mha-owned="calendar-today"] > span::after {
            content:""; position:absolute; top:-5px; left:3px; width:2px; height:6px;
            background:currentColor; border-radius:2px;
          }
          [data-mha-owned="calendar-today"] > span::after { left:auto; right:3px; }
          ha-dropdown[slot="title"] > ha-button[slot="trigger"] {
            position:absolute; inset-inline-start:8px; top:calc(100% + var(--mha-calendar-row,44px));
            height:40px; max-width:calc(100% - 208px); display:flex; align-items:center;
          }
          ha-dropdown[slot="title"] > ha-button[slot="trigger"]::part(base) {
            font-size:14px; padding-inline:8px; height:34px; min-height:34px; max-width:100%;
          }
          ha-dropdown[slot="title"] > ha-button[slot="trigger"]::part(label) {
            white-space:normal; line-height:1.1; overflow-wrap:anywhere;
          }
        }
        @container mha-calendar-mobile (width < 355px) {
          ha-dropdown[slot="title"] > ha-button[slot="trigger"]::part(base) { font-size:13px; padding-inline:4px; }
        }
        ha-dropdown:is([slot="title"],[data-mha-drawer])::part(menu) { padding:8px; box-sizing:border-box; text-align:start; }
        ha-dropdown:is([slot="title"],[data-mha-drawer]) > ha-dropdown-item[type="checkbox"]::part(label) {
          white-space:normal; overflow-wrap:anywhere; min-width:0; line-height:1.35;
        }
        ha-dropdown[data-mha-drawer] > ha-button[slot="trigger"] {
          display:flex; z-index:2; position:fixed; top:auto; left:calc(16px + env(safe-area-inset-left)); right:auto;
          bottom:calc(16px + env(safe-area-inset-bottom)); width:48px; max-width:none; height:48px;
        }
        ha-dropdown[data-mha-drawer] > ha-button[slot="trigger"]::part(base) {
          height:48px; width:48px; padding:0; border-radius:50%; box-shadow:var(--ha-card-box-shadow,0 2px 8px #0003);
        }
        ha-dropdown[data-mha-drawer] > ha-button::part(label) { position:absolute; clip-path:inset(50%); }
        ha-dropdown[data-mha-drawer] > ha-button::part(end) { display:none; }
        ha-dropdown[data-mha-drawer] > ha-button::part(base)::before {
          content:""; background:currentColor; width:19px; height:2px; box-shadow:0 6px,0 -6px;
        }
        ha-dropdown[data-mha-drawer]::part(menu) {
          width:min(340px,83vw); height:calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
          overflow-y:auto; overscroll-behavior:contain; padding:18px 12px;
          border-radius:24px; background:var(--ha-card-background,var(--card-background-color));
          backdrop-filter:var(--ha-card-backdrop-filter,none);
        }
        [data-mha-owned="calendar-view"] { min-height:48px; border-radius:12px; }
        ha-dropdown[data-mha-drawer] > ha-dropdown-item {
          ${typeof values["shape.buttons"] === "string" ? `border-radius:${values["shape.buttons"]};` : ""}
        }
        [data-mha-owned="calendar-view"][aria-current="true"] {
          background:color-mix(in srgb,var(--primary-color) 18%,transparent); font-weight:600;
        }
        ha-dropdown[data-mha-drawer] > * { flex:none; }
        ha-dropdown[data-mha-drawer] > ha-dropdown-item[type="checkbox"] {
          height:auto; padding-block:9px; box-sizing:border-box;
        }
        [data-mha-owned="calendar-filters"] { padding:12px 16px; font-size:14px; color:var(--secondary-text-color); }
        ha-full-calendar { --calendar-border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg)); --calendar-border-width:1px; }
      ` : "");
    case "ha-full-calendar": {
      const panelRoot = acrossShadow(host, "ha-panel-calendar")?.shadowRoot;
      if (!panelRoot) return "";
      return calendarRules(panelRoot, values, true) + (values["native.calendar"] === true ? `
        .navigation { gap: 4px; }
        .navigation > .prev { order: 0; }
        .navigation > .today { order: 1; margin: 0; }
        .navigation > .next { order: 2; }
        /* Keep both native control groups and their handlers. Only the
           narrow header splits navigation and view selection this way. */
        .header:has(> .controls.buttons) {
          display:grid; grid-template-columns:44px minmax(0,1fr) 44px;
          align-items:center; row-gap:6px; padding-block:6px 10px;
        }
        .header > .controls:not(.buttons), .header > .controls:not(.buttons) > div { display:contents; }
        .header > .controls > h1 {
          grid-area:1/2; margin:0; align-self:center; text-align:center; white-space:normal;
          font-size:clamp(18px,5.6vw,24px); line-height:1.2;
        }
        .header > .controls:not(.buttons) .prev { grid-area:1/1; justify-self:center; }
        .header > .controls:not(.buttons) .next { grid-area:1/3; justify-self:center; }
        .header > .controls.buttons {
          grid-column:1/-1; display:flex; align-items:center; justify-content:space-between;
          flex-wrap:wrap; gap:4px; margin:0;
        }
        .header > .controls.buttons > .today { margin:0; }
        .header > .controls.buttons > div { margin-inline-start:auto; }
        @container mha-calendar-mobile (width > 0px) {
          :host([narrow]) .header[data-mha-period][data-mha-drawer] { display:none; }
          :host([narrow]) .header[data-mha-period] > .controls:not(.buttons) { display:none; }
          :host([narrow]) .header > .controls.buttons { min-height:40px; }
          :host([narrow]) .header > .controls.buttons > .today { display:none; }
        }
        :host([narrow]) #calendar:has(.ha-fc-listWeek) {
          background:transparent; border:0; --fc-classic-background:transparent;
        }
        :host([narrow]) #calendar .ha-fc-list-day {
          margin:0 12px 12px; width:auto; overflow:clip;
          border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,12px));
          background-color:var(--ha-card-background,var(--card-background-color));
          border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));
          box-shadow:var(--ha-card-box-shadow,none);
        }
        :host([narrow]) #calendar .ha-fc-list-day-header {
          border-top:0; border-bottom:1px solid var(--divider-color);
          flex-wrap:wrap; gap:4px 8px;
        }
        :host([narrow]) #calendar .ha-fc-list-day-text:last-child { margin-inline-start:auto; }
        :host([narrow]) #calendar .ha-fc-list-day [role="listitem"] + [role="listitem"] {
          border-top:1px solid var(--divider-color);
        }
        :host([narrow]) #calendar .ha-fc-list-event:is(:hover,:focus-visible) {
          background-color:color-mix(in srgb,var(--primary-color) 10%,var(--ha-card-background,var(--card-background-color)));
        }
      ` : "");
    }
    case "ha-top-app-bar-fixed":
      return ((values["native.activity"] === true && acrossShadow(host, "ha-panel-logbook")) ||
        (values["native.history"] === true && acrossShadow(host, "ha-panel-history"))) ? `
        /* Unlike overflow:hidden, clip cannot scroll on focus or via
           scrollIntoView. Keep the header slot entirely non-scrollable. */
        :host { height:var(--mha-records-height) !important; max-height:var(--mha-records-height) !important; overflow:clip !important; }
        .top-app-bar-fixed-adjust { overflow:clip !important; min-height:0; overscroll-behavior:none; }
        .top-app-bar.scrolled:not(.pane-header) { box-shadow:none; }
        :host([data-mha-records-period]) #actions { gap:8px; }
        :host([data-mha-records-period]) ::slotted(.toolbar[data-mha-period-toolbar]) { flex:none; align-self:center; }
      ` : "";
    case "ha-two-pane-top-app-bar-fixed":
      return ((values["native.todo"] === true && acrossShadow(host, "ha-panel-todo")) ||
        (values["native.calendar"] === true && acrossShadow(host, "ha-panel-calendar"))) ? `
        #title, .pane { border-inline-end:0!important; border-right:0!important; }
        .pane .footer { border:0!important; }
        ${acrossShadow(host, "ha-panel-calendar") ? `
          :host([narrow]) #navigation { padding-inline-end:0; }
          :host([narrow]) #actions { padding-inline-start:0; }
          :host([narrow]) #navigation .title { flex:1; padding-inline:0; text-align:center; }
          :host([data-mha-calendar-mobile]) #navigation .title { text-align:start; padding-inline-start:8px; }
        ` : ""}
      ` : "";
    case "hui-todo-list-card":
      return values["native.todo"] === true && acrossShadow(host, "ha-panel-todo") ? `
        .divider { display:none!important; }
      ` : "";
    case "ha-panel-history":
      return values["native.history"] === true ? panel + recordsPopoverBlur(values) + history : "";
    case "state-history-charts":
      return values["native.history"] === true && acrossShadow(host, "ha-panel-history") ? chartGroups : "";
    case "ha-panel-logbook":
      return values["native.activity"] === true ? panel + recordsPopoverBlur(values) + activity : "";
    case "ha-logbook-renderer":
      return values["native.activity"] === true && acrossShadow(host, "ha-panel-logbook") ? activityFeed(activitySurface) : "";
    case "ha-logbook-entry":
      return values["native.activity"] === true && acrossShadow(host, "ha-panel-logbook") ? activityEntry(activitySurface) : "";
    default:
      return "";
  }
}
