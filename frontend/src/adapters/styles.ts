import { makeBackground, type Values } from "../registry";
import { frameRules } from "./frame";
import { nativePageRules } from "./native-pages";
import { acrossShadow } from "./shadow";
import { floatingSidebarRules } from "./sidebar";
import { floatingPageHeaderContextRules, headerAppearance, headerContextRules, headerRules, hasHeaderAppearance, mobilePhone, nativeHeaderBandRules, nativeHeaderRules, pageHeaderGeometry } from "./header";
import { tileSliderRules } from "./tile-slider";

type Rule = [selector: string, declarations: string];
const shadows: Record<string, string> = {
  none: "none",
  soft: "0 2px 8px color-mix(in srgb, black 17%, transparent)",
  lifted: "0 8px 24px color-mix(in srgb, black 24%, transparent)",
};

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
    "box-shadow": shadow === undefined ? undefined : shadows[shadow],
  };
}

const soft = "color-mix(in srgb,var(--primary-color) 12%,transparent)";
const controlPresets: Record<string, string> = {
  soft: css({ "background-color": soft }),
  outline: css({ "background-color": "transparent", "box-shadow": "inset 0 0 0 1px var(--divider-color)" }),
  filled: css({ "background-color": "var(--primary-color)", color: "var(--text-primary-color,var(--primary-background-color))" }),
};

function controlRules(type: string, selector: string, values: Values, suffix: string): Rule[] {
  const enabled = `${selector}:not([disabled]):not([aria-disabled="true"])`;
  const neutral = get(values, "buttons.inactive");
  const active = get(values, "buttons.active");
  const hover = get(values, "buttons.hover");
  return [
    [`${enabled}${suffix}`, controlPresets[get(values, type) ?? ""] ?? ""],
    [`${enabled}:not([active]):not([aria-pressed="true"]):not([selected])${suffix}`, css({ "background-color": neutral })],
    [`${enabled}:is([active],[aria-pressed="true"],[selected])${suffix}`, css({ "background-color": active })],
    [`${enabled}:hover${suffix}`, css({ "background-color": hover })],
  ];
}

function dashboardRules(values: Values, floatingSidebar: boolean): Rule[] {
  const tabs = get(values, "tabs.style");
  const header = ".header:where(:not(.edit-mode .header))";
  const background = makeBackground(values["background.kind"], values["background.color"], values["background.end"],
    values["background.image"], values["background.angle"]);
  const blur = get(values, "background.blur");
  const dim = get(values, "background.dim");
  const appearance = headerAppearance(values, floatingSidebar, true);
  const tabsSelector = ".toolbar ha-tab-group";
  const tab = ".toolbar ha-tab-group-tab";
  return [
    [tabsSelector, css({
      "--ha-tab-indicator-color": tabs === "pills" || tabs === "underline" ? "transparent" : undefined,
    })],
    [`${header} ha-tab-group`, css({ "--ha-tab-active-text-color": appearance.ink })],
    [`${header} ha-tab-group::part(scroll-button)`, floatingSidebar ?
      css({ background: !appearance.samePage ? `linear-gradient(90deg,${appearance.band},transparent)` : "transparent" }) : ""],
    [`${header} ha-tab-group::part(scroll-button-end)`, floatingSidebar ?
      css({ background: !appearance.samePage ? `linear-gradient(270deg,${appearance.band},transparent)` : "transparent" }) : ""],
    ["ha-tab-group[data-mha-tab-list]", tabs === "hidden" ? "display:none!important" : ""],
    [`${tab}[aria-selected="true"]::part(base)`, css({
      "box-shadow": tabs === "underline" ? "inset 0 -3px currentColor" : undefined,
      "background-color": tabs === "pills" ? "color-mix(in srgb,currentColor 20%,transparent)" : undefined,
    })],
    [`${tab}::part(base)`, css({ "border-radius": tabs === "pills" ? "999px" : undefined })],
    ["ha-tab-group-tab[data-mha-tab]::part(base)", "font-size:0!important"],
    ["ha-tab-group-tab[data-mha-tab] > ha-icon:not([data-mha-owned])", "display:none!important"],
    ["[data-mha-tab-text]", "font-size:var(--ha-font-size-m,14px);white-space:nowrap"],
    ["[data-mha-dashboard-title]", "font-size:var(--ha-font-size-l,16px);font-weight:600;max-width:35%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"],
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
    ["[data-mha-action-trigger]", "display:grid;place-items:center;width:44px;height:40px;margin-inline:4px;color:inherit;background:color-mix(in srgb,currentColor 9%,transparent);border:none;border-radius:var(--ha-button-border-radius,14px);cursor:pointer;transition:background-color .15s ease"],
    ["[data-mha-action-trigger]:is(:hover,[aria-expanded=true])", "background:color-mix(in srgb,currentColor 17%,transparent)"],
    ["[data-mha-action-trigger]:focus-visible", "outline:2px solid currentColor;outline-offset:2px"],
    ["[data-mha-action-trigger] ha-svg-icon", "--mdc-icon-size:22px;pointer-events:none"],
    ["hui-view-background", css({
      "--view-background": background,
      "--view-background-opacity": background ? "1" : undefined,
      "background-size": background ? "cover" : undefined,
      "background-position": background ? "center" : undefined,
      filter: blur === undefined ? undefined : `blur(${blur})`,
    })],
    ["hui-view-background::after", dim === undefined ? "" :
      `content:"";position:absolute;inset:0;pointer-events:none;background:rgb(0 0 0 / ${dim}%);`],
  ];
}

const cardSelectors = "ha-card";
const cardsNative = "var(--ha-card-background,var(--card-background-color,var(--primary-background-color)))";

export function styleFlags(values: Values): Record<string, boolean> {
  const keys = Object.keys(values);
  const has = (...prefixes: string[]) => keys.some((key) => prefixes.some((prefix) => key.startsWith(prefix)));
  const sidebarSurface = ["color", "opacity", "blur", "border", "dividers", "shadow"].some((key) => Object.hasOwn(values, `sidebar.${key}`));
  return {
    profileColors: has("palette.primary", "palette.accent"),
    cards: has("cards.", "shape.tiles"),
    heading: sidebarSurface || keys.some((key) => key !== "tiles.slider" && !key.startsWith("sidebar.")),
    tileSliders: values["tiles.slider"] === "oneui" || values["tiles.slider"] === "material",
    sidebar: sidebarSurface || has("shape.buttons"),
    floatingSidebar: values["sidebar.floating"] === true,
    sidebarTitle: typeof values["sidebar.title"] === "string",
    header: hasHeaderAppearance(values),
    dashboard: has("header.", "tabs.", "title.", "background."),
    frame: values["frame.enabled"] === true,
    dialog: has("dialog."),
    menus: has("cards.", "palette.card", "shape.fields"),
    native: values["native.activity"] === true || values["native.history"] === true || values["native.todo"] === true || values["native.settingsIcons"] === true,
    controls: has("buttons.", "shape.chips"),
    fields: has("fields.", "shape.fields"),
    icons: has("icons."),
  };
}

export function rulesFor(root: ShadowRoot, values: Values, flags: Record<string, boolean>): string {
  const name = root.host.localName;
  if (name === "ha-control-slider") return flags.tileSliders ? tileSliderRules(root, values["tiles.slider"]) : "";
  const rules: Rule[] = [];
  if (name === "ha-theme-settings" && Object.keys(values).length && acrossShadow(root.host, "ha-pick-theme-row")) {
    rules.push(
      ["ha-radio-option", "border:1px solid var(--divider-color);border-radius:var(--ha-button-border-radius,14px);background:var(--ha-card-background,var(--card-background-color));margin:4px;min-width:64px"],
      ["ha-radio-option::part(control)", "display:none!important"],
      ["ha-radio-option::part(label)", "padding:12px 16px!important;justify-content:center"],
      ['ha-radio-option[aria-checked="true"]', "color:var(--primary-color);border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 15%,var(--ha-card-background,var(--card-background-color)))"],
    );
  }
  if (flags.profileColors && name === "ha-theme-settings" && acrossShadow(root.host, "ha-pick-theme-row")) {
    rules.push(["ha-list-item-base:has(.color-pickers), .reset-row", "display:none!important"]);
  }
  if (flags.cards && root.querySelector(cardSelectors)) {
    rules.push([cardSelectors, css({
      ...surface(values, "cards", cardsNative),
      "--ha-card-border-color": get(values, "cards.border"),
      "--ha-card-border-width": get(values, "cards.borderWidth"),
    })]);
    if (name === "hui-tile-card") rules.push([":host", css({ "--ha-card-border-radius": get(values, "shape.tiles") })]);
  }
  if (name === "hui-heading-card" && flags.heading) {
    rules.push(["ha-card", "background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border:0!important;box-shadow:none!important;--ha-card-background:transparent!important;--ha-card-border-width:0px!important;--ha-card-box-shadow:none!important"]);
  }
  if (name === "ha-sidebar" && flags.sidebar) {
    const divider = values["sidebar.dividers"];
    const border = get(values, "sidebar.border");
    const width = flags.floatingSidebar || divider === false ? "0" : divider === true || border ? "1px" : undefined;
    rules.push(
      [":host", css({
        ...surface(values, "sidebar", "var(--sidebar-background-color)"),
        ...(flags.floatingSidebar ? { "box-shadow": undefined } : {}),
        "border-inline-end": width === undefined ? undefined : `${width} solid ${border ?? "var(--divider-color)"}`,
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
    !!acrossShadow(root.host, "ha-panel-lovelace,ha-panel-home");
  if (mainDashboard && (flags.dashboard || flags.floatingSidebar)) rules.push(...dashboardRules(values, !!flags.floatingSidebar));
  if (flags.dialog && name === "ha-drawer") {
    rules.push(["wa-drawer::part(dialog)::backdrop", "backdrop-filter:var(--ha-dialog-scrim-backdrop-filter,none)"]);
  }
  if (flags.icons && ["ha-sidebar", "ha-config-navigation-list"].includes(name)) rules.push(["[data-mha-original-icon]", "display:none!important"]);
  if (flags.controls) {
    if (root.querySelector("ha-button")) rules.push(...controlRules("buttons.button", "ha-button", values, "::part(base)"));
    const chips = ":is(ha-assist-chip,ha-filter-chip,ha-input-chip,ha-chip)";
    if (root.querySelector(chips)) {
      rules.push([chips, css({ "--ha-button-border-radius": get(values, "shape.chips") })]);
      rules.push(...controlRules("buttons.chip", chips, values, "::part(base)"));
    }
    if (name === "ha-badge") {
      const style = get(values, "buttons.badge");
      rules.push([":host(:not([disabled])) .badge:not(:focus-visible)", controlPresets[style ?? ""] ?? ""]);
      rules.push([":host(:not([active]):not([selected]):not([aria-pressed=true])) .badge", css({ "background-color": get(values, "buttons.inactive") })]);
      rules.push([":host(:is([active],[selected],[aria-pressed=true])) .badge", css({ "background-color": get(values, "buttons.active") })]);
      rules.push([":host(:not([disabled])) .badge:hover", css({ "background-color": get(values, "buttons.hover") })]);
    }
  }
  if (flags.menus && ["ha-dropdown", "ha-generic-picker"].includes(name)) {
    rules.push([name === "ha-dropdown" ? "#menu" : "wa-popover::part(body)", css({
      ...surface(values, "cards", cardsNative, get(values, "palette.card")),
      "border-color": get(values, "cards.border"),
      "border-width": get(values, "cards.borderWidth"),
      "border-radius": get(values, "shape.fields"),
    })]);
  }
  if ((flags.menus || flags.fields) && name === "ha-picker-combo-box") {
    rules.push([':host([mode="popover"]) ha-input-search', "padding-inline:0!important"]);
  }
  if (flags.fields && name === "ha-picker-field") {
    const field = get(values, "fields.style");
    rules.push([":host(:not(:focus-within):not([invalid])) .field:not(.disabled)", css({
      "background-color": field === "outline" ? "transparent" : field === "filled" ?
        "color-mix(in srgb,var(--primary-color) 19%,var(--ha-color-form-background))" : field === "soft" ? soft : undefined,
      "box-shadow": field === "outline" ? "inset 0 0 0 1px var(--divider-color)" : undefined,
    })]);
    rules.push([".field", css({ "border-radius": get(values, "shape.fields") })]);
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
  const header = mainDashboard && (flags.header || flags.floatingSidebar) ? headerRules(values, !!flags.floatingSidebar, {
    surface: ".header:where(:not(.edit-mode .header))", divider: ".toolbar:where(:not(.edit-mode .toolbar))", dashboard: true,
  }) : (flags.header || flags.floatingSidebar) ? nativeHeaderRules(root, values, !!flags.floatingSidebar) : "";
  return targeted + header + (name === "home-assistant-main" && (flags.header || flags.floatingSidebar) ? headerContextRules : "") +
    (name === "home-assistant-main" && flags.floatingSidebar && !mobilePhone() ? nativeHeaderBandRules : "") +
    (flags.native ? nativePageRules(root, values) : "") +
    (flags.frame && !mobilePhone() && (name !== "hui-root" || mainDashboard) ? `@media (min-width:871px){${frameRules(name, values)}}` : "") +
    (flags.floatingSidebar ? floatingSidebarRules(root, values, shadows[get(values, "sidebar.floatingShadow") ?? ""]) : "") +
    (flags.floatingSidebar && !mobilePhone() ? (name === "home-assistant-main" ? floatingPageHeaderContextRules :
      name === "hui-root" && !mainDashboard ? "" : pageHeaderGeometry(root, mainDashboard)) : "");
}
