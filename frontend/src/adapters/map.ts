import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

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
  const shadow = values["cards.shadow"];
  const base = typeof surface === "string" ? surface : "var(--ha-card-background,var(--card-background-color))";
  const paint = typeof opacity === "number" ? `color-mix(in srgb,${base} ${opacity}%,transparent)` :
    typeof surface === "string" ? surface : undefined;
  const declarations = [
    paint === undefined ? "" : `background-color:${paint}!important;`,
    typeof blur === "string" ? `backdrop-filter:blur(${blur})!important;-webkit-backdrop-filter:blur(${blur})!important;` : "",
    typeof radius === "string" ? `border-radius:${radius}!important;` : "",
    typeof border === "string" ? `border-color:${border}!important;border-style:solid;` : "",
    typeof width === "string" ? `border-width:${width}!important;border-style:solid;` : "",
    shadow === "none" ? "box-shadow:none!important;" : shadow === "soft" ? "box-shadow:0 2px 8px #0003!important;" :
      shadow === "lifted" ? "box-shadow:0 8px 24px #0004!important;" : "",
  ].join("");
  if (host.localName === "hui-map-card" && floating && isNativeMapDashboard(host)) {
    // HA's panel map already accounts for bleed and overlays when fitting
    // bounds. Extend its native inset, without moving its controls or drawer.
    return `@media (min-width:871px) {
      #root.panel-layout:not(.rtl) { --map-bleed-left:calc(var(--view-container-inset-left,0px) + var(--ha-sidebar-width,0px))!important; }
      #root.panel-layout.rtl { --map-bleed-right:calc(var(--view-container-inset-right,0px) + var(--ha-sidebar-width,0px))!important; }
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
