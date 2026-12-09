import { t, getLanguage } from "../i18n";
import { frameRadius as automaticFrameRadius } from "../adapters/frame";
import { sidebarFloatingGap, sidebarRadius } from "../adapters/sidebar";
import { surfaceShadow } from "../adapters/shadows";
import { html, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { makeBackground, type Mode, type Values } from "../registry";

function token(values: Values, key: string, inherited: string): string {
  return typeof values[key] === "string" ? String(values[key]) : inherited;
}

function glyph(icon: string) {
  return html`<ha-icon .icon=${icon} aria-hidden="true"></ha-icon>`;
}

export function appearancePreview(values: Values, mode: Mode, inheritedMode: Mode) {
  const opposite = mode !== inheritedMode;
  const dark = mode === "dark";
  const surface = token(values, "palette.background", opposite ? dark ? "#1e2529" : "#eff3f4" : "var(--primary-background-color)");
  const card = token(values, "cards.color", token(values, "palette.card",
    opposite ? dark ? "#293238" : "#fafcfc" : "var(--ha-card-background,var(--card-background-color))"));
  const primary = token(values, "palette.primary", opposite ? dark ? "#9ad3e2" : "#155e6e" : "var(--primary-color)");
  const accent = token(values, "palette.accent", primary);
  const page = makeBackground(values["background.kind"], values["background.color"], values["background.end"], values["background.image"], values["background.angle"]);
  const opacity = values["cards.opacity"];
  const sidebar = token(values, "sidebar.color", token(values,"palette.secondaryBackground",card));
  const samePage = values["header.sameAsPage"] === true || (values["sidebar.floating"] === true && values["header.sameAsPage"] !== false && values["header.color"] === undefined);
  const header = samePage ? (values["background.kind"] === "solid" ? token(values,"background.color",surface) : surface) : token(values,"header.color",surface);
  const headerOpacity = values["header.opacity"];
  const frameMargin = values["frame.enabled"] === true ? token(values, "frame.margin", "14px") : "0px";
  const frameRadius = values["frame.enabled"] === true ? automaticFrameRadius(values) : "0px";
  const full = {
    "--sample-primary": primary,
    "--sample-on-primary": token(values, "palette.onPrimary", dark ? "#152225" : "#fff"),
    "--sample-accent": accent,
    "--sample-text": token(values, "palette.text", opposite ? dark ? "#edf2f4" : "#1b272a" : "var(--primary-text-color)"),
    "--sample-muted": token(values, "palette.secondaryText", opposite ? dark ? "#b5c0c4" : "#435257" : "var(--secondary-text-color)"),
    "--sample-surface": surface,
    "--sample-card": typeof opacity === "number" ? `color-mix(in srgb,${card} ${opacity}%,transparent)` : card,
    "--sample-border": token(values, "cards.border", token(values, "palette.border", opposite
      ? dark ? "#47565c" : "#d1dce1" : "var(--divider-color)")),
    "--sample-radius": token(values, "shape.cards", "var(--ha-card-border-radius,12px)"),
    "--sample-button": token(values, "shape.buttons", "var(--ha-button-border-radius,16px)"),
    "--sample-badge": token(values, "shape.badges", "var(--ha-badge-border-radius,14px)"),
    "--sample-page": page ?? surface,
    "--sample-sidebar": sidebar,
    "--sample-card-shadow": surfaceShadow(values["cards.shadow"],card,opacity) ?? "none",
    "--sample-sidebar-shadow": surfaceShadow(values[values["sidebar.floating"]===true?"sidebar.floatingShadow":"sidebar.shadow"],sidebar,values["sidebar.opacity"]) ?? "none",
    "--sample-header-shadow": surfaceShadow(values["header.shadow"],header,values["header.opacity"]) ?? "none",
    "--sample-header": typeof headerOpacity === "number" ? `color-mix(in srgb,${header} ${headerOpacity}%,transparent)` : header,
    "--sample-header-blur": typeof values["header.blur"] === "string" ? `blur(${values["header.blur"]})` : "none",
    "--sample-frame-gap": `calc(${frameMargin} * .55)`,
    "--sample-sidebar-gap": `calc(${sidebarFloatingGap} * .64)`,
    "--sample-sidebar-radius": `calc(${values["sidebar.radius"] ?? sidebarRadius} * .64)`,
    "--sample-frame-radius": `calc(${frameRadius} * .64)`,
    "--sample-frame-border": token(values, "frame.border", "var(--sample-border)"),
  };
  const tabs = values["tabs.style"];
  const content = values["tabs.content"];
  return html`<figure class="sample-stage" style=${styleMap(full)} aria-label=${t("ui.sample_dashboard_preview")}>
    <div class="sample" ?data-floating-sidebar=${values["sidebar.floating"]===true}>
      <div class="sample-rail" aria-hidden="true">
        <span class="sample-current">${glyph("mdi:home-outline")}</span>
        <span>${glyph("mdi:lightbulb-outline")}</span><span>${glyph("mdi:history")}</span>
        <span class="sample-user">${glyph("mdi:account-circle-outline")}</span>
      </div>
      <div class="sample-page">
        <div class="sample-header">
          <strong style=${styleMap({visibility:values["title.visible"]===false?"hidden":"visible"})}>${t("ui.home_maison")}</strong>
          ${tabs === "hidden" ? html`<span>${t("ui.views")} ${glyph("mdi:chevron-down")}</span>` : html`<span class="sample-tab ${tabs === "pills" || tabs === "underline" ? tabs : ""}">
            ${content === "icon" || content === "both" ? glyph("mdi:home-outline") : nothing}
            ${content !== "icon" ? t("ui.home") : nothing}</span>`}
          <span class="sample-menu">${glyph(values["header.actions"] === true ? "mdi:dots-horizontal" : "mdi:dots-vertical")}</span>
        </div>
        <div class="sample-body">
          <div class="sample-room"><strong>${t("ui.living_room")}</strong><span>${t("ui.overview_vue_densemble")}</span></div>
          <div class="sample-card">
            <div class="sample-metric"><span class="sample-current">${glyph("mdi:thermometer")}</span>
              <div><span>${t("ui.temperature")}</span><strong>${new Intl.NumberFormat(getLanguage()).format(21.5)} <small>°C</small></strong></div>
            </div>
            <div class="sample-chart" aria-hidden="true">
              ${[23, 30, 25, 42, 37, 61, 51, 73, 66, 88, 76, 65, 91, 82, 100].map((height) =>
                html`<i style=${styleMap({ "--bar-height": `${height}%` })}></i>`)}
            </div>
          </div>
          <div class="sample-controls">
            <span class="sample-button" data-button=${String(values["buttons.button"] ?? "native")}>
              ${glyph("mdi:lightbulb-on-outline")} ${t("ui.lights")}</span>
            <span class="sample-badge">${glyph("mdi:water-percent")} 46 %</span>
          </div>
        </div>
      </div>
    </div>
  </figure>`;
}
