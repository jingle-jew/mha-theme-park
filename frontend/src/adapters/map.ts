import { cardShadow } from "./shadows";
import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { mobilePhone } from "./header";

type MapDashboard = HTMLElement & {
  lovelace?: { editMode?: boolean; rawConfig?: { strategy?: { type?: string } } };
};

export function isNativeMapDashboard(host: Element): boolean {
  const dashboard = acrossShadow(host, "hui-root") as MapDashboard | null;
  return dashboard?.lovelace?.rawConfig?.strategy?.type === "map" &&
    dashboard.lovelace.editMode !== true && !dashboard.hasAttribute("embedded");
}

export function mapRules(root: ShadowRoot, values: Values): string {
  const host = root.host;
  const floating = values["sidebar.floating"] === true;
  const surface = values["cards.color"] ?? values["palette.card"];
  const opacity = values["cards.opacity"];
  const blur = values["cards.blur"];
  const radius = values["shape.cards"];
  const buttons = values["shape.buttons"];
  const border = values["cards.border"];
  const width = values["cards.borderWidth"];
  const shadow = cardShadow(values);
  const base = typeof surface === "string" ? surface : "var(--ha-card-background,var(--card-background-color))";
  const paint = typeof opacity === "number" ? `color-mix(in srgb,${base} ${opacity}%,transparent)` :
    typeof surface === "string" ? surface : undefined;
  const declarations = [
    paint === undefined ? "" : `background-color:${paint}!important;`,
    typeof blur === "string" ? `backdrop-filter:blur(${blur})!important;-webkit-backdrop-filter:blur(${blur})!important;` : "",
    typeof radius === "string" ? `border-radius:${radius}!important;` : "",
    typeof border === "string" ? `border-color:${border}!important;border-style:solid;` : "",
    typeof width === "string" ? `border-width:${width}!important;border-style:solid;` : "",
    shadow === undefined ? "" : `box-shadow:${shadow}!important;`,
  ].join("");
  if (host.localName === "hui-map-card" && floating && !mobilePhone() && isNativeMapDashboard(host)) {
    // Keep the native map, drawer and controls together inside the panel.
    // Removing bleed also lets HA calculate bounds using the visible map.
    return `@media (min-width:871px) {
      :host { display:block; margin:var(--mha-sidebar-gap,8px);
        width:calc(100% - 2 * var(--mha-sidebar-gap,8px));
        height:calc(100% - 2 * var(--mha-sidebar-gap,8px))!important; }
      #root { --map-bleed-left:0px!important; --map-bleed-right:0px!important; --map-bleed-bottom:0px!important; }
      #card:has(#root) { overflow:hidden!important;
        border-radius:${typeof radius === "string" ? radius : "var(--restore-card-border-radius,var(--ha-border-radius-lg))"}!important;
        ${declarations} }
      #root ha-map { border-radius:0!important; }
      /* HA can render the native map without its panel-layout class. */
      #root:not(.panel-layout) { padding-bottom:0!important; }
      #root:not(.panel-layout) #buttons { left:auto; inset-inline-end:3px; }
      #root:not(.panel-layout) ha-map {
        --ha-map-left-inset:calc(var(--overview-width,0px) + 2 * var(--ha-space-3) + var(--map-bleed-left));
        --ha-map-right-inset:var(--map-bleed-right);
        --ha-map-bottom-inset:var(--map-bleed-bottom);
      }
      #root:not(.panel-layout).rtl ha-map,
      #root:not(.panel-layout):dir(rtl) ha-map {
        --ha-map-left-inset:var(--map-bleed-left);
        --ha-map-right-inset:calc(var(--overview-width,0px) + 2 * var(--ha-space-3) + var(--map-bleed-right));
      }
    }`;
  }
  if (host.localName === "hui-map-overview") {
    return (declarations ? `.panel:not(.sheet){${declarations}}.panel.sheet{color:var(--primary-text-color)}` : "") +
      (typeof buttons === "string" ? `.tabs,.tabs .pill,.tabs button,ha-list-item-button,ha-list-item-button::part(base){border-radius:${buttons}!important;}` : "");
  }
  if (host.localName === "ha-map" && acrossShadow(host, "hui-map-card,ha-panel-map")) {
    return declarations ? `.maplibregl-popup-content,.leaflet-popup-content-wrapper,.leaflet-tooltip{${declarations}color:var(--primary-text-color)!important;}` : "";
  }
  return "";
}
