import { surfaceShadow } from "./shadows";
import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
const opaqueHeaderColor = /^#(?:[\da-f]{3}f?|[\da-f]{6}(?:ff)?)$/i;

/** Existing sidebar preferences retain their layout until explicitly overridden. */
export function detachedHeader(values: Values): boolean {
  return (values["native.floatingHeader"] ?? values["sidebar.floating"]) === true;
}

export function usesFloatingHeaderBackground(values: Values): boolean {
  return detachedHeader(values) && values["header.sameAsPage"] !== false && values["header.color"] === undefined;
}

export function floatingHeaderBackground(values: Values): string {
  const color = values["background.color"];
  return values["background.kind"] === "solid" && typeof color === "string" && opaqueHeaderColor.test(color)
    ? color : "var(--primary-background-color)";
}

export function headerTextOn(color: string): string | undefined {
  if (!opaqueHeaderColor.test(color)) return undefined;
  const digits = color.slice(1);
  const channels = digits.length <= 4
    ? [...digits.slice(0, 3)].map((digit) => parseInt(digit + digit, 16))
    : [0, 2, 4].map((offset) => parseInt(digits.slice(offset, offset + 2), 16));
  const [red = 0, green = 0, blue = 0] = channels.map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "black" : "white";
}

const nativePaint = "var(--mha-header-inherited-bg,var(--app-header-background-color,var(--primary-color)))";
const nativeInk = "var(--mha-header-inherited-text,var(--app-header-text-color,white))";
const nativeBlur = "var(--mha-header-inherited-blur,var(--app-header-backdrop-filter,none))";
const nativeDivider = "var(--mha-header-inherited-divider,var(--app-header-border-bottom,none))";

// Resolve these at the application shell before native panels can replace the
// app-header tokens with local sidebar colors (e.g. ha-panel-config).
export const headerContextRules = `:host {
  --mha-header-inherited-bg: var(--app-header-background-color,var(--primary-color));
  --mha-header-inherited-text: var(--app-header-text-color,white);
  --mha-header-inherited-blur: var(--app-header-backdrop-filter,none);
  --mha-header-inherited-divider: var(--app-header-border-bottom,none);
}`;
// The sidebar retains HA's native row height. Only the page surface gains
// the leading space required by the floating sidebar's actual top inset.
const pageHeaderTop = "var(--mha-page-header-top,var(--safe-area-inset-top,0px))";
export const panelHeaderSelector = "[data-mha-panel-header]";
export const panelHeaderRules = `
  ha-drawer:has(> ${panelHeaderSelector}) {
    --mha-panel-header-height:calc(var(--header-height,56px) + ${pageHeaderTop});
  }
  ha-drawer > ${panelHeaderSelector} {
    --mha-frame-app-height:var(--mha-panel-header-height);
    height:var(--mha-panel-header-height)!important;
  }
  ${panelHeaderSelector} + partial-panel-resolver {
    height:calc(100% - var(--mha-panel-header-height));
  }
  ${panelHeaderSelector} + partial-panel-resolver > :is(ha-panel-custom,ha-panel-app) {
    --safe-area-inset-top:0px;
  }
  ${panelHeaderSelector} + partial-panel-resolver > ha-panel-custom {
    display:block;
    height:100%;
    box-sizing:border-box;
    contain:layout;
    overflow:auto;
  }
  ${panelHeaderSelector} + partial-panel-resolver > ha-panel-custom > iframe {
    height:100%!important;
  }
`;
export const floatingPageHeaderContextRules = `
  @media (min-width:871px) {
    :host {
      --mha-page-header-base-top: max(0px,calc(var(--safe-area-inset-top,0px) - var(--mha-frame-top,0px)));
      --mha-page-header-top: var(--mha-page-header-base-top);
    }
    :host(:not([modal])) {
      --mha-page-header-top: max(var(--mha-sidebar-gap,8px),var(--mha-page-header-base-top));
      --mha-page-app-row-height: var(--header-height,56px);
    }
  }`;

/** Defaults for ordinary independent toolbar actions. Native rules specifying
 * their own gap win over these zero-specificity selectors. */
export function headerButtonSpacing(root: ShadowRoot): string {
  switch (root.host.localName) {
    case "hui-root":
      return `:where(.action-items) { column-gap:4px; }
        :where(.action-items:has(> ha-button)) { column-gap:8px; }`;
    case "ha-header-bar":
    case "ha-top-app-bar-fixed":
    case "ha-two-pane-top-app-bar-fixed":
      return `:where(#actions) { column-gap:4px; }
        :where(:host(:has(> ha-button[slot="actionItems"]))) :where(#actions) { column-gap:8px; }`;
    default:
      return "";
  }
}

export function pageHeaderGeometry(root: ShadowRoot, dashboard: boolean): string {
  if (mobilePhone()) return "";
  let rules = "";
  if (dashboard) {
    rules = `
      .header { padding-top:${pageHeaderTop}!important; }
      hui-view-container { padding-top:calc(var(--header-height,56px) + ${pageHeaderTop} + var(--view-container-padding-top,0px))!important; }
      hui-view-container.has-tab-bar { padding-top:calc(var(--header-height,56px) + var(--tab-bar-height,56px) - 2px + ${pageHeaderTop})!important; }
    `;
  } else {
    const host = root.host;
    if (acrossShadow(host,"ha-dialog,ha-bottom-sheet,hui-root")) return "";
    const parentRoot = host.getRootNode();
    const parent = host.parentElement ?? (parentRoot instanceof ShadowRoot ? parentRoot.host : null);
    if (parent && acrossShadow(parent,nativeHeaderHosts.join(","))) return "";
    switch (host.localName) {
      case "ha-top-app-bar-fixed":
      case "ha-two-pane-top-app-bar-fixed":
        rules = `
          .top-app-bar { padding-top:${pageHeaderTop}!important; }
          .top-app-bar-fixed-adjust { top:calc(var(--total-top-app-bar-height,0px) + ${pageHeaderTop})!important; }
          .shadow-container { top:calc(-1 * (var(--total-top-app-bar-height,0px) + ${pageHeaderTop})); height:calc(var(--total-top-app-bar-height,0px) + ${pageHeaderTop}); }
        `;
        break;
      case "hass-subpage":
        rules = `
          .toolbar { padding-top:${pageHeaderTop}!important; }
          .content { height:calc(100% - 1px - var(--header-height,56px) - ${pageHeaderTop} - var(--safe-area-inset-bottom,0px))!important; }
        `;
        break;
      case "hass-tabs-subpage":
        rules = `
          .toolbar { padding-top:${pageHeaderTop}!important; height:calc(var(--header-height,56px) + ${pageHeaderTop})!important; }
          .container { height:calc(100% - var(--header-height,56px) - ${pageHeaderTop})!important; }
        `;
        break;
      case "ha-panel-app":
        rules = `
          .header { padding-top:${pageHeaderTop}!important; height:calc(var(--mha-page-app-row-height,40px) + ${pageHeaderTop})!important; }
          .header + iframe { height:calc(100% - var(--mha-page-app-row-height,40px) - ${pageHeaderTop})!important; }
        `;
        break;
      case "ha-panel-calendar":
        rules = `
          ha-full-calendar { height:calc(100dvh - var(--mha-frame-y,0px) - var(--header-height,56px) - ${pageHeaderTop} - max(0px,calc(var(--safe-area-inset-bottom,0px) - var(--mha-frame-bottom,0px))))!important; }
        `;
        break;
      default:
        return "";
    }
  }
  return `@media (min-width:871px){${rules}}`;
}

const pagePaint = "var(--primary-background-color)";
export const visualHeaderKeys = [
  "header.color", "header.sameAsPage", "header.opacity", "header.blur",
  "header.border", "header.divider", "header.shadow",
] as const;

export function hasHeaderAppearance(values: Values): boolean {
  return visualHeaderKeys.some((key) => Object.hasOwn(values, key));
}

export function mobilePhone(): boolean {
  return /iphone|ipod|android.*mobile/i.test(navigator.userAgent);
}

/** Match the compact editor on narrow screens and keep phones compact in landscape. */
export function mobileLayout(): boolean {
  return mobilePhone() || window.matchMedia("(max-width:600px)").matches;
}

function get(values: Values, key: string): string | undefined {
  const value = values[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}

function css(properties: Record<string, string | undefined>): string {
  return Object.entries(properties).filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}:${value}!important;`).join("");
}

export function headerAppearance(values: Values, floating: boolean, dashboard: boolean) {
  const active = floating || hasHeaderAppearance(values);
  const samePage = values["header.sameAsPage"] === true || (floating && usesFloatingHeaderBackground(values));
  const explicitColor = get(values, "header.color");
  const opacity = get(values, "header.opacity");
  const blur = get(values, "header.blur");
  const explicitSeparator = values["header.divider"] === false ? "none" :
    values["header.divider"] === true || values["header.border"] !== undefined
      ? `1px solid ${get(values, "header.border") ?? "var(--divider-color)"}` : undefined;
  const separator = explicitSeparator ?? (active ? nativeDivider : undefined);
  // Matching selects the base color, independently of the requested opacity.
  // A non-solid wallpaper uses the theme's page tone as its color fallback.
  const page = dashboard ? floatingHeaderBackground(values) : pagePaint;
  const paint = samePage ? page : explicitColor ??
    (active ? nativePaint : undefined);
  const shadow = surfaceShadow(values["header.shadow"]);
  const color = opacity === "0" ? "transparent" : opacity === undefined || opacity === "100" ? paint :
    `color-mix(in srgb,${paint ?? nativePaint} ${opacity}%,transparent)`;
  const filter = blur === undefined ? (active ? (samePage ? "none" : nativeBlur) : undefined) : `blur(${blur})`;
  const ink = samePage
    ? (dashboard && (opacity === undefined || opacity === "100") ? headerTextOn(page) : undefined) ?? "var(--primary-text-color)"
    : (explicitColor && (opacity === undefined || opacity === "100") ? headerTextOn(explicitColor) : undefined) ??
      (active ? nativeInk : undefined);
  const band = color ?? nativePaint;
  const bandBlur = filter ?? (samePage ? "none" : nativeBlur);
  const extend = floating;
  return { color, filter, shadow, separator, ink, band, bandBlur, extend, samePage };
}

export interface HeaderTarget {
  surface: string;
  divider: string;
  text?: string;
  height?: string;
  toolbar?: boolean;
  dashboard?: boolean;
}

/** Render the same appearance on each native header target. The band is visual
 * only: controls, navigation, layout, and dialog headers remain native. */
export function headerRules(values: Values, floating: boolean, target: HeaderTarget): string {
  const { surface, divider, text, toolbar, dashboard = false } = target;
  const a = headerAppearance(values, floating, dashboard);
  const base = css({
    "background-color": a.color,
    "backdrop-filter": a.filter,
    "-webkit-backdrop-filter": a.filter,
    "box-shadow": a.shadow,
    color: a.ink,
    "--app-header-text-color": a.ink === nativeInk ? "var(--mha-header-inherited-text,white)" : a.ink,
    "--app-header-selection-bar-color": a.ink,
    "--sidebar-icon-color": a.ink,
  });
  const separator = css({ "border-bottom": a.separator });
  const content = text && a.ink ? `${text}{${css({ color: a.ink })}}` : "";
  const plain = `${base ? `${surface}{${base}}` : ""}${separator ? `${divider}{${separator}}` : ""}${content}`;
  // On phones an implicit floating-sidebar default must not restyle native
  // pages. Explicit header preferences still apply to their native surface.
  const implicitNative = !dashboard && !hasHeaderAppearance(values);
  const plainRules = implicitNative ? `@media (min-width:871px){${plain}}` : plain;
  if (!a.extend || mobilePhone()) return implicitNative && mobilePhone() ? "" : plainRules;
  const extendedSurface = css({
    "background-color": "transparent",
    "backdrop-filter": "none",
    "-webkit-backdrop-filter": "none",
    "box-shadow": a.shadow === undefined ? undefined : "none",
  });
  const bandRule = `content:"";position:absolute;pointer-events:none;box-sizing:border-box;
    inset-inline:var(--mha-sidebar-gap,8px);top:${pageHeaderTop};bottom:0;
    background-color:${a.band};backdrop-filter:${a.bandBlur};-webkit-backdrop-filter:${a.bandBlur};
    border-radius:var(--ha-card-border-radius,var(--mha-sidebar-radius,0px));z-index:-1;
    ${a.shadow === undefined ? "" : `box-shadow:${a.shadow};`}
    ${a.separator === undefined ? "" : `border-bottom:${a.separator};`}`;
  return `${plainRules}@media (min-width:871px){
    ${surface}{${extendedSurface}isolation:isolate;${surface === ".toolbar" || toolbar ? "position:relative;z-index:4;" : ""}}
    ${surface}::before{${bandRule}}
    ${a.separator === undefined ? "" : `${divider}{border-bottom:none!important;}`}
  }`;
}

export const nativeHeaderHosts = [
  "ha-top-app-bar-fixed", "ha-two-pane-top-app-bar-fixed", "hass-subpage", "hass-tabs-subpage", "ha-panel-app",
] as const;

function nativeHeaderTarget(root: ShadowRoot): HeaderTarget | undefined {
  const { host } = root;
  if (acrossShadow(host, "ha-dialog,ha-bottom-sheet,hui-root")) return;
  switch (host.localName) {
    case "mha-theme-park-editor":
      return { surface: ".native-fallback-header", divider: ".native-fallback-header" };
    case "ha-top-app-bar-fixed":
    case "ha-two-pane-top-app-bar-fixed":
      return { surface: ".top-app-bar", divider: ".top-app-bar:not(.has-sub-row) .row, .top-app-bar .sub-row:not([hidden])" };
    case "hass-subpage":
      return { surface: ".toolbar", divider: ".toolbar-content",
        text: ".toolbar-content, .toolbar a, .toolbar ha-menu-button, .toolbar ha-icon-button-arrow-prev" };
    case "hass-tabs-subpage":
      return { surface: ".toolbar", divider: ".toolbar",
        text: ".toolbar-content, .toolbar a, .toolbar ha-menu-button, .toolbar ha-icon-button-arrow-prev" };
    case "ha-panel-app":
      return { surface: ".header", divider: ".header" };
    default:
      return;
  }
}

export function nativeHeaderRules(root: ShadowRoot, values: Values, floating: boolean): string {
  if (floating && root.host.localName === "ha-config-integrations-dashboard" && !mobilePhone()) {
    return "@media (min-width:871px){:host .search{background:transparent!important;border-bottom-color:transparent!important;box-shadow:none!important}}";
  }
  const target = nativeHeaderTarget(root);
  if (!target) return "";
  // Native panels keep their own surface. The shell paints only the missing
  // horizontal interval, outside the panel's clipping/stacking context.
  return headerRules(values, floating, target);
}

/** Native scroll containers normally begin below their toolbar, so there is
 * nothing for a translucent header to reveal or blur. Opt in only for explicit
 * translucent/blurred headers and known single-pane scroll layouts. Padding
 * preserves the initial content position and the native scroll range. */
export function nativeHeaderScrollRules(root: ShadowRoot, values: Values): string {
  if (!nativeHeaderTarget(root)) return "";
  const opacity = values["header.opacity"], blur = values["header.blur"], color = values["header.color"];
  const translucentColor = typeof color === "string" && (color === "transparent" ||
    /^#[\da-f]{3}[\da-e]$/i.test(color) || /^#[\da-f]{6}(?!ff$)[\da-f]{2}$/i.test(color));
  if (!(typeof opacity === "number" && opacity < 100) &&
    !(typeof blur === "string" && parseFloat(blur) > 0) && !translucentColor) return "";
  const height = `calc(var(--header-height,56px) + ${pageHeaderTop})`;
  switch (root.host.localName) {
    case "ha-top-app-bar-fixed":
    case "ha-two-pane-top-app-bar-fixed":
      // Split panes own independent scrolling and retain their native layout.
      return `.top-app-bar-fixed-adjust:not(.top-app-bar-fixed-adjust--pane) {
        top:0!important;
        padding-top:calc(var(--total-top-app-bar-height,0px) + ${pageHeaderTop})!important;
        scroll-padding-top:calc(var(--total-top-app-bar-height,0px) + ${pageHeaderTop});
      }`;
    case "hass-subpage":
      return `.toolbar:has(+ .content:not(.not-scrollable)) {
        position:absolute;top:0;inset-inline:0;z-index:4;
      }
      .content:not(.not-scrollable) {
        box-sizing:border-box;
        height:calc(100% - 1px - var(--safe-area-inset-bottom,0px))!important;
        padding-top:${height}!important;scroll-padding-top:${height};
      }`;
    case "hass-tabs-subpage":
      // Match the same toolbar/container pair in both rules. CSS disallows nested :has().
      // The native host is static on some pages; anchor the toolbar to the panel, not the viewport.
      return `:host { position:relative; }
      .toolbar:has(+ .container):not(:has(+ .container > .pane)) { position:absolute;top:0;inset-inline:0;z-index:4; }
      .toolbar + .container:not(:has(> .pane)) { height:100%!important; }
      .toolbar + .container:not(:has(> .pane)) > .content { padding-top:${height}!important;scroll-padding-top:${height}; }`;
    default:
      return "";
  }
}

export const nativeHeaderBandRules = `
  @media (min-width:871px) {
    [data-mha-native-header-band] {
      position:fixed; box-sizing:border-box; pointer-events:none;
      z-index:5; border-top-left-radius:var(--mha-frame-radius,0px);
      border-top-right-radius:0;
      clip-path:inset(0 0 -80px 0);
    }
    [data-mha-native-header-band][data-side="right"] {
      border-top-left-radius:0; border-top-right-radius:var(--mha-frame-radius,0px);
    }
    :host([modal]) [data-mha-native-header-band] { display:none; }
  }
  @media (max-width:870px) { [data-mha-native-header-band] { display:none; } }
`;

/** Continue the native bar behind the sidebar without changing panel overflow,
 * overlapping translucent surfaces, or creating a second interactive header. */
export class NativeHeaderBand {
  #main?: HTMLElement;
  #header?: HTMLElement;
  #divider?: HTMLElement;
  #band?: HTMLElement;
  #resize?: ResizeObserver;
  #attributes?: MutationObserver;
  #frame = 0;

  apply(main: HTMLElement | undefined, hosts: Iterable<HTMLElement>, enabled: boolean): void {
    if (!enabled || mobilePhone() || !main?.shadowRoot || main.hasAttribute("modal") || innerWidth <= 870) {
      this.clear();
      return;
    }
    const panel = main.shadowRoot.querySelector("partial-panel-resolver");
    if (!panel) { this.clear(); return; }
    const shell = getComputedStyle(main);
    const top = parseFloat(shell.getPropertyValue("--mha-frame-top")) || 0;
    // Custom properties may be calc()/max() strings. The drawer rectangle
    // gives the actual resolved bounds in both framed and unframed modes.
    const drawer = main.shadowRoot.querySelector("ha-drawer");
    const expectedTop = drawer?.getBoundingClientRect().top ?? top;
    const candidates: { header: HTMLElement; divider: HTMLElement; rect: DOMRect }[] = [];
    for (const host of hosts) {
      const root = host.shadowRoot;
      if (!host.isConnected || !root || (acrossShadow(host, "partial-panel-resolver") !== panel &&
        !(host.matches(panelHeaderSelector) && host.nextElementSibling === panel))) continue;
      const target = host.localName === "hui-root" && !host.hasAttribute("embedded")
        ? {surface: ".header", divider: ".toolbar"} : nativeHeaderTarget(root);
      const header = target && root.querySelector<HTMLElement>(target.surface);
      if (!target || !header) continue;
      const rect = header.getBoundingClientRect();
      const style = getComputedStyle(header);
      if (!rect.width || !rect.height || style.visibility === "hidden" || style.display === "none" ||
        Math.abs(rect.top - expectedTop) > 3) continue;
      const divider = [...root.querySelectorAll<HTMLElement>(target.divider)].filter(node => {
        const box = node.getBoundingClientRect();
        return box.height > 0 && box.width > 0 && getComputedStyle(node).display !== "none";
      }).sort((a,b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0] ?? header;
      candidates.push({ header, divider, rect });
    }
    candidates.sort((a,b) => b.rect.width - a.rect.width);
    const active = candidates[0];
    if (!active) { this.clear(); return; }
    if (main !== this.#main || active.header !== this.#header || active.divider !== this.#divider) {
      this.clear();
      this.#main = main;
      this.#header = active.header;
      this.#divider = active.divider;
      const band = document.createElement("div");
      band.dataset.mhaOwned = "";
      band.dataset.mhaNativeHeaderBand = "";
      band.setAttribute("aria-hidden", "true");
      main.shadowRoot.append(band);
      this.#band = band;
      this.#resize = new ResizeObserver(this.#schedule);
      this.#resize.observe(main);
      this.#resize.observe(active.header);
      this.#resize.observe(active.divider);
      if (drawer) this.#resize.observe(drawer);
      this.#attributes = new MutationObserver(this.#schedule);
      this.#attributes.observe(active.header, { attributes:true, attributeFilter:["class","style","hidden"] });
      this.#attributes.observe(main, { attributes:true, attributeFilter:["modal","expanded","style","dir"] });
    }
    this.#paint();
  }

  #schedule = (): void => {
    if (!this.#frame) this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#paint();
    });
  };

  #paint(): void {
    const main = this.#main, header = this.#header, divider = this.#divider, band = this.#band;
    if (!main || !header || !divider || !band) return;
    const drawer = main.shadowRoot?.querySelector("ha-drawer");
    const bounds = drawer?.getBoundingClientRect();
    const rect = header.getBoundingClientRect();
    if (!header.isConnected || !bounds || !rect.width || !rect.height || main.hasAttribute("modal") ||
      Math.abs(rect.top - bounds.top) > 3) { band.hidden = true; return; }
    const sidebar = drawer?.shadowRoot?.querySelector(".sidebar-shell")?.getBoundingClientRect();
    const rtl = sidebar ? sidebar.left > bounds.left + bounds.width / 2 : getComputedStyle(main).direction === "rtl";
    const left = rtl ? rect.right : bounds.left;
    const right = rtl ? bounds.right : rect.left;
    if (right - left <= 0) { band.hidden = true; return; }
    const style = getComputedStyle(header);
    const line = getComputedStyle(divider);
    band.hidden = false;
    band.dataset.side = rtl ? "right" : "left";
    band.style.left = `${left}px`;
    band.style.top = `${rect.top}px`;
    band.style.width = `${right - left}px`;
    band.style.height = `${rect.height}px`;
    band.style.backgroundColor = style.backgroundColor;
    const filter = style.getPropertyValue("backdrop-filter") || style.getPropertyValue("-webkit-backdrop-filter");
    band.style.setProperty("backdrop-filter", filter);
    band.style.setProperty("-webkit-backdrop-filter", filter);
    band.style.boxShadow = style.boxShadow;
    band.style.borderBottom = `${line.borderBottomWidth} ${line.borderBottomStyle} ${line.borderBottomColor}`;
  }

  clear(): void {
    this.#resize?.disconnect();
    this.#attributes?.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#band?.remove();
    this.#band = this.#header = this.#divider = this.#main = undefined;
    this.#resize = this.#attributes = undefined;
  }
}
