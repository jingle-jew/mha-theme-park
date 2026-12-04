import { html, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { makeBackground, type Values } from "../registry";
import type { Hass } from "../ha";
import { drawGauge, gaugeAvailable, gaugeMotionStyles, gaugeStyles, type GaugeData, type GaugeStyle } from "../charts/gauge-geometry";

function token(values: Values, key: string, inherited: string): string {
  return typeof values[key] === "string" ? String(values[key]) : inherited;
}

export function appearancePreview(values: Values) {
  const base = token(values, "palette.primary", "var(--primary-color)");
  const card = token(values, "cards.color", token(values, "palette.card", "var(--ha-card-background,var(--card-background-color))"));
  const page = makeBackground(values["background.kind"], values["background.color"], values["background.end"], values["background.image"], values["background.angle"]);
  const opacity = values["cards.opacity"];
  const full = {
    "--sample-primary": base,
    "--sample-accent": token(values, "palette.accent", "var(--accent-color)"),
    "--sample-text": token(values, "palette.text", "var(--primary-text-color)"),
    "--sample-surface": token(values, "palette.background", "var(--primary-background-color)"),
    "--sample-card": typeof opacity === "number" ? `color-mix(in srgb,${card} ${opacity}%,transparent)` : card,
    "--sample-border": token(values, "cards.border", token(values, "palette.border", "var(--divider-color)")),
    "--sample-radius": token(values, "shape.cards", "var(--ha-card-border-radius,12px)"),
    "--sample-button": token(values, "shape.buttons", "var(--ha-button-border-radius,16px)"),
    "--sample-page": page ?? "var(--sample-surface)",
    "--sample-sidebar": token(values, "sidebar.color", "var(--sidebar-background-color)"),
    "--sample-header": values["header.sameAsPage"] === true ? "var(--sample-surface)" : token(values, "header.color", "var(--app-header-background-color)"),
  };
  const tabs = values["tabs.style"];
  const content = values["tabs.content"];
  return html`<div class="sample" style=${styleMap(full)}>
    <div class="sample-rail" aria-hidden="true">
      ${["mdi:view-dashboard-outline", "mdi:chart-line", "mdi:cog-outline"].map((icon) => html`<ha-icon .icon=${icon}></ha-icon>`)}
    </div>
    <div class="sample-page">
      <div class="sample-header">
        ${values["title.visible"] === false ? nothing : html`<span>Dashboard</span>`}
        ${tabs === "hidden" ? html`<span>Vues ▾</span>` : html`<span class="sample-tab ${tabs === "pills" || tabs === "underline" ? tabs : ""}">
          ${content === "icon" || content === "both" ? html`<ha-icon .icon=${"mdi:home"}></ha-icon>` : nothing}
          ${content !== "icon" ? "Accueil" : nothing}</span>`}
      </div>
      <div class="sample-card">
        <strong>Carte</strong>
        <div class="swatches"><span></span><span></span><span></span></div>
        <div class="sample-chips"><span class="sample-button">Bouton</span><span class="sample-badge">Badge</span></div>
        <div class="sample-field" data-field=${String(values["fields.style"] ?? "native")}>Champ</div>
      </div>
    </div>
  </div>`;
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
