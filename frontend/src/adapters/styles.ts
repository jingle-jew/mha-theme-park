import { type Values } from "../registry";
import { pageBackground, pageBackgroundRules } from "./page-background";
import { frameRules } from "./frame";
import { surfaceShadow, cardPaint, sidebarSurfaceShadow } from "./shadows";
import { animationRules } from "./animations";
import { nativeFabRules, nativeFabSelector, nativePageRules } from "./native-pages";
import { acrossShadow } from "./shadow";
import { floatingSidebarRules, sidebarDividerRules, sidebarSideRules, notificationRules, notificationSide } from "./sidebar";
import { floatingPanelRules } from "./floating-panels";
import { headerClockRules } from "./header-clock";
import { detachedHeader, nativeHeaderBandRules, floatingPageHeaderContextRules, headerAppearance, headerTextOn, headerButtonSpacing, headerContextRules, headerRules, hasHeaderAppearance, mobileLayout, mobilePhone, nativeHeaderRules, nativeHeaderScrollRules, pageHeaderGeometry, panelHeaderRules } from "./header";
import { tileSliderRules } from "./tile-slider";
import { mapRules } from "./map";
import { calendarSurfaceRules } from "./calendar-surface";
import { nativeListRules } from "./native-lists";
import { profileModeRules } from "./profile-mode";

type Rule = [selector: string, declarations: string];
function get(values: Values, key: string): string | undefined {
  const value = values[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}

function css(properties: Record<string, string | undefined>): string {
  return Object.entries(properties).filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}:${value}!important;`).join("");
}

function surface(values: Values, prefix: string, native: string, paint?: string): Record<string, string | undefined> {
  const color = get(values, `${prefix}.color`) ?? paint;
  const opacity = get(values, `${prefix}.opacity`);
  const blur = get(values, `${prefix}.blur`);
  const shadow = get(values, `${prefix}.shadow`);
  return {
    "background-color": opacity === undefined ? color : `color-mix(in srgb,${color ?? native} ${opacity}%,transparent)`,
    "backdrop-filter": blur === undefined ? undefined : `blur(${blur})`,
    "box-shadow": surfaceShadow(shadow),
  };
}

const soft = "color-mix(in srgb,var(--primary-color) 12%,transparent)";
const controlPresets: Record<string, string> = {
  soft: css({ "background-color": soft, color: "var(--ha-color-on-primary-normal,var(--primary-color))" }),
  outline: css({ "background-color": "transparent", color: "var(--ha-color-on-primary-normal,var(--primary-color))", "box-shadow": "inset 0 0 0 1px var(--divider-color)" }),
  filled: css({ "background-color": "var(--primary-color)", color: "var(--ha-color-on-primary-loud,var(--text-primary-color,var(--primary-background-color)))" }),
};

function paintWithContrast(color: string | undefined): string {
  return css({ "background-color": color, color: color === undefined ? undefined :
    headerTextOn(color) ?? (color === "transparent" ? "var(--primary-text-color)" : undefined) });
}

function preset(style: string | undefined, values: Values): string {
  if (style === "filled") {
    const primary = get(values, "palette.primary");
    const ink = get(values, "palette.onPrimary") ?? (primary && headerTextOn(primary));
    return controlPresets.filled + css({ color: ink || undefined });
  }
  return controlPresets[style ?? ""] ?? "";
}

function controlRules(type: string, selector: string, values: Values, suffix: string): Rule[] {
  // Disabled chips keep their surface and HA's disabled behavior. Hover stays interactive only.
  const enabled = `${selector}:not([disabled]):not([aria-disabled="true"])`;
  const base = type === "buttons.chip" ? selector : enabled;
  const neutral = get(values, "buttons.inactive");
  const active = get(values, "buttons.active");
  const hover = get(values, "buttons.hover");
  return [
    [`${base}${suffix}`, preset(get(values, type), values)],
    [`${base}:not([active]):not([aria-pressed="true"]):not([selected])${suffix}`, paintWithContrast(neutral)],
    [`${base}:is([active],[aria-pressed="true"],[selected])${suffix}`, paintWithContrast(active)],
    [`${enabled}:hover${suffix}`, paintWithContrast(hover)],
  ];
}

function dashboardRules(values: Values, detached: boolean): Rule[] {
  const tabs = get(values, "tabs.style");
  const header = ".header:where(:not(.edit-mode .header))";
  const {paint:background,blur,dim} = pageBackground(values);
  const appearance = headerAppearance(values, detached, true);
  const tabsSelector = ":is(.toolbar,.tab-bar):where(:not(.edit-mode *)) ha-tab-group";
  const tab = ":is(.toolbar,.tab-bar):where(:not(.edit-mode *)) ha-tab-group-tab";
  return [
    [tabsSelector, css({
      "--ha-tab-indicator-color": tabs === "pills" || tabs === "underline" ? "transparent" : undefined,
    })],
    [`${header} ha-tab-group`, css({ "--ha-tab-active-text-color": appearance.ink })],
    [`${header} ha-tab-group::part(scroll-button)`, detached ?
      css({ background: !appearance.samePage ? `linear-gradient(90deg,${appearance.band},transparent)` : "transparent" }) : ""],
    [`${header} ha-tab-group::part(scroll-button-end)`, detached ?
      css({ background: !appearance.samePage ? `linear-gradient(270deg,${appearance.band},transparent)` : "transparent" }) : ""],
    ["ha-tab-group[data-mha-tab-list]", tabs === "hidden" ? "display:none!important" : ""],
    [`${tab}[aria-selected="true"]::part(base)`, css({
      "box-shadow": tabs === "underline" ? "inset 0 -3px currentColor" : undefined,
      "background-color": tabs === "pills" ? "color-mix(in srgb,currentColor 20%,transparent)" : undefined,
    })],
    [`${tab}::part(base)`, css({
      "border-radius": tabs === "pills" ? "999px" : undefined,
      "height": tabs === "pills" ? "36px" : undefined,
      "min-height": tabs === "pills" ? "0" : undefined,
      "padding-block": tabs === "pills" ? "0" : undefined,
      "padding-inline": tabs === "pills" ? "12px" : undefined,
      "margin-block": tabs === "pills" ? "auto" : undefined,
      "align-items": tabs === "pills" ? "center" : undefined,
    })],
    [`${tab}`, tabs === "pills" ? "display:flex;align-items:center;margin-inline:2px" : ""],
    ["ha-tab-group-tab[data-mha-tab]::part(base)", "font-size:0!important"],
    ["ha-tab-group-tab[data-mha-tab] > ha-icon:not([data-mha-owned])", "display:none!important"],
    ["[data-mha-tab-text]", "font-size:var(--ha-font-size-m,14px);white-space:nowrap"],
    // Keep the native title's flex space: display:none would remove the
    // element responsible for pushing the action buttons to the trailing edge.
    [".toolbar:where(:not(.edit-mode *)):not(:has(ha-icon-button-arrow-prev)) > .main-title",
      values["title.visible"] === false ? "visibility:hidden!important" : ""],
    [".toolbar:where(:not(.edit-mode *)) > :is(.action-items,[data-mha-action-menu])",
      values["title.visible"] !== undefined || (values["header.actions"] === true && !mobileLayout()) || tabs === "hidden" ? "margin-inline-start:auto;flex:none" : ""],
    ["[data-mha-hide]", "display:none!important"],
    ["[data-mha-menu]", "position:relative;color:inherit;flex:none"],
    ["[data-mha-menu] summary", "cursor:pointer;padding:8px;white-space:nowrap"],
    ["[data-mha-menu] nav", "position:absolute;inset-block-start:100%;inset-inline-end:0;z-index:10;min-width:13rem;max-width:85vw;padding:4px;background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;color:var(--primary-text-color);box-shadow:0 6px 18px #0003"],
    ["[data-mha-views] nav", "inset-inline-start:0;inset-inline-end:auto"],
    ["[data-mha-menu] :is(a,button)", "display:block;width:100%;box-sizing:border-box;padding:10px;text-align:start;text-decoration:none;font:inherit;color:inherit;background:none;border:none;cursor:pointer"],
    ["[data-mha-menu] :is(a,button):hover", "background:var(--secondary-background-color)"],
    ["[data-mha-action-menu]", "--wa-border-radius-m:16px;--ha-dropdown-font-size:14px;flex:none"],
    ["[data-mha-action-menu]::part(menu)", "min-width:12rem;border-radius:16px"],
    ["[data-mha-action-menu] ha-dropdown-item", "border-radius:10px"],
    ["hui-view-background", css({
      "--view-background": background,
      "--view-background-opacity": background ? "1" : undefined,
      // The application shell paints an explicit wallpaper once across the
      // panel and sidebar. Keep the native component and its configuration
      // intact without painting its dimming/transparent layers a second time.
      opacity: background !== undefined ? "0" : undefined,
      "background-size": background ? "cover" : undefined,
      "background-position": background ? "center" : undefined,
      filter: blur === undefined ? undefined : `blur(${blur})`,
    })],
    ["hui-view-background::after", dim === undefined ? "" :
      `content:"";position:absolute;inset:0;pointer-events:none;background:rgb(0 0 0 / ${dim}%);`],
  ];
}

const cardSelectors = "ha-card:not(.text-only)";
const cardsNative = cardPaint;
/** Shared surface declarations for real cards and entity-free card demonstrations. */
export function cardSurfaceProperties(values: Values): Record<string,string|undefined> {
  return {...surface(values,"cards",cardsNative),
    "--ha-card-border-color":get(values,"cards.border"),
    "--ha-card-border-width":get(values,"cards.borderWidth")};
}

/** Keep the original native player in its own grid row; no overlay, cloned
 * controls, or fixed viewport width. The actual intrinsic player height is
 * reserved even on narrow screens and when the native player changes. */
export function floatingMediaPlayerRules(values: Values): string {
  if(values["native.mediaFloating"]!==true)return "";
  const surface=cardSurfaceProperties(values);
  return `
    :host {
      display:grid;grid-template-rows:minmax(0,1fr) auto;
      height:calc(100dvh - var(--mha-frame-y,0px));
      box-sizing:border-box;min-width:0;min-height:0;
      padding-bottom:max(0px,calc(var(--safe-area-inset-bottom,0px) - var(--mha-frame-bottom,0px)));
    }
    ha-top-app-bar-fixed { --mha-frame-app-height:100%; height:100%!important; min-height:0; --safe-area-inset-bottom:0px; }
    ha-media-player-browse { height:100%!important; }
    :host > ha-bar-media-player {
      position:relative!important;bottom:auto!important;inset-inline:auto!important;
      width:auto!important;min-width:0;justify-self:stretch;
      margin-left:max(12px,var(--safe-area-inset-left,0px))!important;
      margin-right:max(12px,var(--safe-area-inset-right,0px))!important;
      margin-bottom:12px!important;margin-top:0;
      border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color))!important;
      border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,18px))!important;
      background-color:${cardsNative};
      box-shadow:var(--ha-card-box-shadow,none);
      backdrop-filter:var(--ha-card-backdrop-filter,none);
      -webkit-backdrop-filter:var(--ha-card-backdrop-filter,none);
      ${css({...surface,"-webkit-backdrop-filter":surface["backdrop-filter"]})}
    }
  `;
}

export function styleFlags(values: Values): Record<string, boolean> {
  const keys = Object.keys(values).filter(key=>!key.startsWith("animations.")&&!key.startsWith("screensaver."));
  const has = (...prefixes: string[]) => keys.some((key) => prefixes.some((prefix) => key.startsWith(prefix)));
  const sidebarSurface = ["color", "opacity", "blur", "border", "dividers", "shadow"].some((key) => Object.hasOwn(values, `sidebar.${key}`));
  return {
    profileColors: has("palette.primary", "palette.accent"),
    profileMode: keys.length > 0,
    animations: values["animations.sidebarItems"]===true || values["animations.settingsItems"]===true || values["animations.newActivity"]===true,
    cards: has("cards.", "shape.tiles"),
    map: has("cards.", "palette.card", "shape.cards", "shape.buttons", "dialog.", "sidebar.floating"),
    heading: sidebarSurface || keys.some((key) => key !== "tiles.slider" && !key.startsWith("sidebar.") &&
      !(key === "native.floatingHeader" && values[key] === false)),
    tileSliders: values["tiles.slider"] === "oneui" || values["tiles.slider"] === "material",
    sidebar: sidebarSurface || has("shape.buttons"),
    detachedHeader: detachedHeader(values),
    floatingSidebar: values["sidebar.floating"] === true,
    sidebarSide: ["left","right"].includes(String(values["sidebar.position"])),
    floatingNotifications: values["sidebar.notificationsTransparent"] !== true && values["sidebar.notificationsFloating"] === true,
    transparentNotifications: values["sidebar.notificationsTransparent"] === true,
    notificationSide: notificationSide(values) !== undefined,
    sidebarTitle: typeof values["sidebar.title"] === "string",
    header: hasHeaderAppearance(values),
    headerClock: values["header.clock"] === true && !mobileLayout(),
    pageBackground: has("background."),
    dashboard: has("header.", "tabs.", "title.", "background."),
    frame: values["frame.enabled"] === true,
    dialog: has("dialog."),
    menus: has("cards.", "palette.card", "palette.secondaryBackground", "shape.fields"),
    native: values["native.floatingLists"] === true || values["native.activity"] === true || values["native.history"] === true || values["native.todo"] === true || values["native.calendar"] === true || values["native.settingsIcons"] === true || values["native.settingsCards"] === true || has("palette."),
    controls: has("buttons.", "shape.chips"),
    buttonSpacing: !!controlPresets[get(values, "buttons.button") ?? ""] ||
      has("shape.buttons", "buttons.inactive", "buttons.active", "buttons.hover"),
    fields: has("fields.", "shape.fields"),
    icons: has("icons."),
  };
}

function buttonSpacingRules(root: ShadowRoot): string {
  if (acrossShadow(root.host, "ha-button-toggle-group,wa-button-group,ha-control-button-group,ha-icon-button-group,ha-segmented-bar,[role=group]")) return "";
  // Ordinary action rows only. A zero-specificity fallback does not replace
  // a native or custom spacing declaration, nor change the container layout.
  const rows = ".actions,.action-buttons,.buttons,.button-row,.button-container,[role=toolbar]";
  const icons = ":is(ha-icon-button,ha-icon-button-arrow-prev,ha-icon-button-arrow-next,ha-menu-button)";
  return `
    :where(${rows}):where(:has(> ${icons} ~ ${icons})) { column-gap:4px; }
    :where(${rows}):where(:has(> ha-button ~ ha-button)) { column-gap:8px; }
  `;
}

export function rulesFor(root: ShadowRoot, values: Values, flags: Record<string, boolean>): string {
  const name = root.host.localName;
  if (name === "ha-control-slider") return flags.tileSliders ? tileSliderRules(root, values["tiles.slider"]) : "";
  const rules: Rule[] = [];
  if (flags.profileColors && name === "ha-theme-settings" && acrossShadow(root.host, "ha-pick-theme-row")) {
    rules.push(["ha-list-item-base:has(.color-pickers), .reset-row", "display:none!important"]);
  }
  if (flags.cards && name !== "hui-heading-card" && root.querySelector(cardSelectors)) {
    rules.push([cardSelectors, css(cardSurfaceProperties(values))]);
    if (name === "hui-tile-card") rules.push([":host", css({ "--ha-card-border-radius": get(values, "shape.tiles") })]);
  }
  if ((name === "hui-heading-card" || name === "hui-markdown-card") && flags.heading) {
    rules.push([name === "hui-heading-card" ? "ha-card" : "ha-card.text-only", "background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border:0!important;box-shadow:none!important;--ha-card-background:transparent!important;--ha-card-border-width:0px!important;--ha-card-box-shadow:none!important"]);
  }
  if (name === "ha-sidebar" && flags.sidebar) {
    const divider = values["sidebar.dividers"];
    const border = get(values, "sidebar.border");
    rules.push(
      [":host", css({
        ...surface(values, "sidebar", "var(--sidebar-background-color)"),
        ...(flags.floatingSidebar ? { "box-shadow": undefined } : {}),
      })],
      [".menu, hr, .divider", css({ "border-color": divider === false ? "transparent" : border })],
      ["ha-list-item-button, ha-list-item-button::part(base), ha-list-item-button.selected::before",
        css({ "border-radius": get(values, "shape.buttons") })],
    );
  }
  if (name === "ha-sidebar" && flags.sidebarTitle && root.querySelector(".menu > .title")) {
    rules.push([".menu > .title", "overflow:hidden;text-overflow:ellipsis"]);
  }
  const mainDashboard = name === "hui-root" && !root.host.hasAttribute("embedded") &&
    !!acrossShadow(root.host, "ha-panel-lovelace,ha-panel-home,ha-panel-energy");
  if (mainDashboard && (flags.dashboard || flags.detachedHeader)) rules.push(...dashboardRules(values, !!flags.detachedHeader));
  if (flags.dialog && name === "ha-drawer") {
    rules.push(["wa-drawer::part(dialog)::backdrop", "backdrop-filter:var(--ha-dialog-scrim-backdrop-filter,none)"]);
  }
  if (flags.icons && ["ha-sidebar", "ha-config-navigation-list"].includes(name)) rules.push(["[data-mha-original-icon]", "display:none!important"]);
  const fallback = get(values, "palette.secondaryBackground") ?? get(values, "palette.card");
  const chips = ":is(ha-assist-chip,ha-filter-chip,ha-input-chip,ha-chip)";
  if (fallback && root.querySelector(chips) && !values["buttons.chip"]) {
    rules.push([`${chips}:not([active],[selected],[aria-pressed=true])::part(base)`, paintWithContrast(fallback)]);
  }
  if (fallback && name === "ha-badge" && !values["buttons.badge"]) {
    rules.push([":host(:not([active],[selected],[aria-pressed=true])) .badge", paintWithContrast(fallback)]);
  }
  if (flags.controls) {
    if (root.querySelector("ha-button")) rules.push(...controlRules("buttons.button", "ha-button", values, "::part(base)"));
    const fab = nativeFabSelector(root);
    if (fab) rules.push([
      `${fab}:not([disabled]):not([aria-disabled="true"]):is(:not([active]):not([aria-pressed="true"]):not([selected]),[active],[aria-pressed="true"],[selected]):hover::part(base)`,
      paintWithContrast(get(values, "buttons.hover")),
    ]);
    if (root.querySelector(chips)) {
      rules.push([chips, css({ "--ha-button-border-radius": get(values, "shape.chips") })]);
      rules.push(...controlRules("buttons.chip", chips, values, "::part(base)"));
    }
    if (name === "ha-badge") {
      const style = get(values, "buttons.badge");
      rules.push([":host .badge:not(:focus-visible), :host([data-mha-pointer-focus]) .badge", preset(style, values)]);
      rules.push([":host(:not([active]):not([selected]):not([aria-pressed=true])) .badge", paintWithContrast(get(values, "buttons.inactive"))]);
      rules.push([":host(:is([active],[selected],[aria-pressed=true])) .badge", paintWithContrast(get(values, "buttons.active"))]);
      rules.push([":host(:not([disabled],[aria-disabled=true])) .badge:hover", paintWithContrast(get(values, "buttons.hover"))]);
    }
  }
  if (flags.menus) {
    const paint = get(values, "cards.color") ?? get(values, "palette.card") ?? get(values, "palette.secondaryBackground");
    const popup = name === "ha-dropdown" ? "#menu" :
      name === "ha-generic-picker" || name === "ha-date-range-nav" ? "wa-popover::part(body)" :
      name === "hui-root" ? "[data-mha-action-menu]::part(menu), [data-mha-menu] nav" : "";
    if (popup) rules.push([popup, css({
      ...surface(values, "cards", cardsNative, paint),
      "border-color": get(values, "cards.border"),
      "border-width": get(values, "cards.borderWidth"),
      "border-radius": get(values, "shape.fields"),
    })]);
    // Sticky labels need a solid backing when results scroll underneath.
    if (name === "ha-picker-combo-box" || name === "ha-list-selectable-virtualized") {
      rules.push(["ha-section-title", css({"background-color": paint, color: paint && "var(--secondary-text-color)"})]);
    }
    if (name === "ha-data-table") {
      rules.push([".group-header-row, .sticky-group-header, .mdc-data-table__header-row",
        css({"background-color": paint})]);
    }
    if (name === "ha-config-integrations-dashboard" || name === "hass-tabs-subpage-data-table") {
      rules.push([name === "ha-config-integrations-dashboard" ? ".search" : ".table-header, .narrow-header-row",
        css({"background-color": paint, "border-color": get(values, "cards.border")})]);
    }
  }
  if (name === "ha-input-search" && (flags.fields || flags.menus)) {
    const field = get(values, "fields.style");
    const paint = get(values, "palette.secondaryBackground") ?? get(values, "cards.color") ?? get(values, "palette.card");
    const fill = field === "outline" ? "transparent" : field === "soft" ? soft :
      field === "filled" ? `color-mix(in srgb,var(--primary-color) 19%,${paint ?? "var(--ha-color-form-background)"})` : paint;
    rules.push(["wa-input::part(base)", css({"border-radius": get(values, "shape.fields")})]);
    rules.push(["wa-input:not([disabled]):not(.invalid):not([aria-invalid=true])::part(base)", css({
      "background-color": fill, color: fill && "var(--primary-text-color)",
    })]);
    rules.push([":host(:not(:focus-within)) wa-input:not([disabled]):not(.invalid):not([aria-invalid=true])::part(base)",
      css({"border-color": get(values, "cards.border") ?? (fill && "var(--divider-color)")})]);
  }
  if ((flags.menus || flags.fields) && name === "ha-picker-combo-box") {
    rules.push([':host([mode="popover"]) ha-input-search', "padding-inline:0!important"]);
  }
  if (flags.fields && name === "mha-theme-park-editor") {
    const field = get(values, "fields.style");
    const fallback = ':is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]),select,textarea)';
    rules.push([fallback, css({ "border-radius": get(values, "shape.fields") })]);
    rules.push([`${fallback}:not(:focus):not(:disabled):not([aria-invalid=true])`, css({
      "background-color": field === "outline" ? "transparent" : field === "filled" ?
        "color-mix(in srgb,var(--primary-color) 19%,var(--ha-color-form-background))" : field === "soft" ? soft : undefined,
      "box-shadow": field === "outline" ? "inset 0 0 0 1px var(--divider-color)" : undefined,
    })]);
  }
  if (flags.fields && name === "ha-picker-field") {
    const field = get(values, "fields.style");
    rules.push([":host(:not(:focus-within):not([invalid]):not([unknown])) :is(.field,ha-combo-box-item):not(.disabled):not([disabled])", css({
      "background-color": field === "outline" ? "transparent" : field === "filled" ?
        "color-mix(in srgb,var(--primary-color) 19%,var(--ha-color-form-background))" : field === "soft" ? soft : undefined,
      "box-shadow": field === "outline" ? "inset 0 0 0 1px var(--divider-color)" : undefined,
    })]);
    rules.push([":is(.field,ha-combo-box-item)", css({ "border-radius": get(values, "shape.fields") })]);
  }
  if (flags.fields && ["ha-input", "ha-textarea", "ha-select", "ha-picker-combo-box"].includes(name)) {
    const field = get(values, "fields.style");
    rules.push([
      ":host(:not(:focus-within)) :is(.input,wa-textarea,wa-select):not([disabled]):not(.invalid):not([aria-invalid=true])::part(base)",
      controlPresets[field ?? ""] ? css({
        "background-color": field === "outline" ? "transparent" : field === "filled" ?
          "color-mix(in srgb,var(--primary-color) 19%,var(--ha-color-form-background))" : soft,
        "box-shadow": field === "outline" ? "inset 0 0 0 1px var(--divider-color)" : undefined,
      }) : "",
    ], [
      ":is(.input,wa-textarea,wa-select)::part(base)",
      css({ "border-radius": get(values, "shape.fields") }),
    ]);
  }
  const targeted = rules.filter(([, declarations]) => declarations).map(([selector, declarations]) => `${selector}{${declarations}}`).join("\n");
  const header = mainDashboard && (flags.header || flags.detachedHeader) ? headerRules(values, !!flags.detachedHeader, {
    surface: ".header:where(:not(.edit-mode .header))", divider: ".toolbar:where(:not(.edit-mode .toolbar))", dashboard: true,
  }) : (flags.header || flags.detachedHeader) ? nativeHeaderRules(root, values, !!flags.detachedHeader) : "";
  const profileModes = flags.profileMode && name === "ha-theme-settings" && acrossShadow(root.host,"ha-pick-theme-row")
    ? profileModeRules + (flags.controls && (controlPresets[get(values,"buttons.button") ?? ""] || values["buttons.inactive"] !== undefined) && values["buttons.active"] === undefined
        ? `[data-mha-theme-mode-buttons] ha-button[aria-pressed="true"]::part(base) { outline:2px solid currentColor!important; outline-offset:-3px!important; }` : "") : "";
  const activitySurface = values["native.activity"] === true && (name === "ha-logbook-renderer" || name === "ha-logbook-entry")
    ? css({...cardSurfaceProperties(values), "border-color":get(values,"cards.border"), "border-width":get(values,"cards.borderWidth")}) : "";
  const cardSurface = cardSurfaceProperties(values);
  const floatingPanels = flags.floatingSidebar && name === "home-assistant-main" ? floatingPanelRules(css({
    ...cardSurface, "background-color": undefined,
    "--mha-floating-panel-paint": cardSurface["background-color"] ?? cardPaint,
    "-webkit-backdrop-filter": cardSurface["backdrop-filter"],
  })) : "";
  return targeted + (flags.pageBackground ? pageBackgroundRules(root,values) : "") + profileModes + (flags.buttonSpacing ? buttonSpacingRules(root) + headerButtonSpacing(root) : "") + (flags.map ? mapRules(root, values) : "") + (flags.animations ? animationRules(root,values) : "") + header + (name === "home-assistant-main" && (flags.header || flags.detachedHeader) ? headerContextRules : "") +
    (flags.native || (name === "ha-config-dashboard" && values["native.collapsibleAlerts"] === true) ? nativePageRules(root, values, activitySurface) : "") +
    (flags.native || flags.controls || flags.cards ? nativeFabRules(root, values) : "") +
    (flags.frame && !mobilePhone() && (name !== "hui-root" || mainDashboard) ? `@media (min-width:871px){${frameRules(name, values)}}` : "") +
    (name === "ha-panel-media-browser" ? floatingMediaPlayerRules(values) : "") +
    (flags.floatingSidebar && !flags.detachedHeader && name === "home-assistant-main" ? nativeHeaderBandRules : "") +
    (flags.floatingSidebar ? floatingSidebarRules(root, values, sidebarSurfaceShadow(values,true)) : "") +
    floatingPanels +
    (name === "home-assistant-main" && (flags.floatingSidebar || flags.detachedHeader || flags.headerClock) ? panelHeaderRules : "") +
    (flags.headerClock ? headerClockRules(root) : "") +
    (flags.sidebarSide ? sidebarSideRules(root, values) : "") + sidebarDividerRules(root, values) +
    (flags.notificationSide || flags.floatingNotifications || flags.transparentNotifications ? notificationRules(root, values, sidebarSurfaceShadow(values,true)) : "") +
    ((flags.detachedHeader || flags.floatingSidebar) && !mobilePhone() ? (name === "home-assistant-main" ? floatingPageHeaderContextRules :
      name === "hui-root" && !mainDashboard ? "" : pageHeaderGeometry(root, mainDashboard)) : "") +
    (flags.header ? nativeHeaderScrollRules(root, values) : "") +
    nativeListRules(root, values, css({...cardSurface, "-webkit-backdrop-filter":cardSurface["backdrop-filter"]})) +
    calendarSurfaceRules(root, values, css({...cardSurface, "-webkit-backdrop-filter":cardSurface["backdrop-filter"]}));
}
