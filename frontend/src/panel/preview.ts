import { html, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { makeBackground, type Mode, type Values } from "../registry";
import type { Hass } from "../ha";
import { drawGauge, gaugeAvailable, gaugeMotionStyles, gaugeStyles, type GaugeData, type GaugeStyle } from "../charts/gauge-geometry";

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
  const frameMargin = values["frame.enabled"] === true ? token(values, "frame.margin", "14px") : "0px";
  const frameRadius = values["frame.enabled"] === true ? token(values, "frame.radius", "24px") : "0px";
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
    "--sample-sidebar": token(values, "sidebar.color", token(values, "palette.secondaryBackground", card)),
    "--sample-header": values["header.sameAsPage"] === true ? surface : token(values, "header.color", surface),
    "--sample-frame-gap": `calc(${frameMargin} * .55)`,
    "--sample-frame-radius": `calc(${frameRadius} * .64)`,
    "--sample-frame-border": token(values, "frame.border", "var(--sample-border)"),
  };
  const tabs = values["tabs.style"];
  const content = values["tabs.content"];
  return html`<figure class="sample-stage" style=${styleMap(full)} aria-label="Aperçu d’exemple du tableau de bord">
    <div class="sample">
      <div class="sample-rail" aria-hidden="true">
        <span class="sample-current">${glyph("mdi:home-outline")}</span>
        <span>${glyph("mdi:lightbulb-outline")}</span><span>${glyph("mdi:history")}</span>
        <span class="sample-user">${glyph("mdi:account-circle-outline")}</span>
      </div>
      <div class="sample-page">
        <div class="sample-header">
          ${values["title.visible"] === false ? nothing : html`<strong>Maison</strong>`}
          ${tabs === "hidden" ? html`<span>Vues ${glyph("mdi:chevron-down")}</span>` : html`<span class="sample-tab ${tabs === "pills" || tabs === "underline" ? tabs : ""}">
            ${content === "icon" || content === "both" ? glyph("mdi:home-outline") : nothing}
            ${content !== "icon" ? "Accueil" : nothing}</span>`}
          <span class="sample-menu">${glyph(values["header.actions"] === true ? "mdi:dots-horizontal" : "mdi:dots-vertical")}</span>
        </div>
        <div class="sample-body">
          <div class="sample-room"><strong>Séjour</strong><span>Vue d’ensemble</span></div>
          <div class="sample-card">
            <div class="sample-metric"><span class="sample-current">${glyph("mdi:thermometer")}</span>
              <div><span>Température</span><strong>21,5 <small>°C</small></strong></div>
            </div>
            <div class="sample-chart" aria-hidden="true">
              ${[23, 30, 25, 42, 37, 61, 51, 73, 66, 88, 76, 65, 91, 82, 100].map((height) =>
                html`<i style=${styleMap({ "--bar-height": `${height}%` })}></i>`)}
            </div>
          </div>
          <div class="sample-controls">
            <span class="sample-button" data-button=${String(values["buttons.button"] ?? "native")}>
              ${glyph("mdi:lightbulb-on-outline")} Lumières</span>
            <span class="sample-badge">${glyph("mdi:water-percent")} 46 %</span>
          </div>
        </div>
      </div>
    </div>
  </figure>`;
}

export function gaugePreview(values: Values, hass?: Hass) {
  const style = values["gauge.style"] as GaugeStyle | undefined;
  if (!style || !gaugeStyles.includes(style)) return nothing;
  let example: { data: GaugeData; label: string } | undefined;
  for (const entity of Object.values(hass?.states ?? {})) {
    // A preview uses configured bounds when possible. Numeric entity states alone do not supply bounds.
    const attrs = entity.attributes;
    if (typeof attrs.min !== "number" || typeof attrs.max !== "number" || entity.state.trim() === "") continue;
    const data: GaugeData = {
      min: attrs.min, max: attrs.max, value: Number(entity.state),
      deviceClass: typeof attrs.device_class === "string" ? attrs.device_class : undefined,
      unit: typeof attrs.unit_of_measurement === "string" ? attrs.unit_of_measurement : undefined,
    };
    if (gaugeAvailable(style, data)) {
      example = { data, label: String(attrs.friendly_name ?? entity.entity_id) };
      break;
    }
  }
  if (!example) {
    // These normalized coordinates are an illustration of geometry, with no entity or measurement.
    const geometry = drawGauge(style, { min: 0, max: 1, value: .62 }, token(values, "gauge.color", "var(--primary-color)"), false);
    return html`<div class="gauge-preview">${geometry}<small>Illustration de la forme</small></div>`;
  }
  return html`<div class="gauge-preview">
    <style>${gaugeMotionStyles}</style>
    ${drawGauge(style, example.data, token(values, "gauge.color", "var(--primary-color)"), values["gauge.animate"] === true)}
    <strong>${example.data.value} ${example.data.unit}</strong><small>${example.label}</small>
  </div>`;
}
