import { html, nothing, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { displayColor } from "./color";
import { type Application, type Definition, type Entry, type Value, validValue } from "../registry";

export const choiceNames: Record<string, string> = {
  native: "Natif", outline: "Contour", filled: "Rempli", soft: "Soft", none: "Aucun", lifted: "Marquée",
  underline: "Souligné", pills: "Pills remplies", hidden: "Masqué", name: "Nom", icon: "Icône",
  both: "Nom et icône", solid: "Couleur unie", gradient: "Dégradé", image: "Image", button: "Bouton de retour",
  oneui: "OneUI", material: "Material",
  ha: "Home Assistant", system: "Appareil", schedule: "Horaires", sun: "Sun", light: "Clair", dark: "Sombre",
  classic: "Classic", glow: "Glow", minimal: "Minimal", step: "Step", bars: "Bars", columns: "Columns",
  band: "Band", ticks: "Ticks", dial: "Dial", ring: "Ring", ruler: "Ruler", liquid: "Liquid",
  thermo: "Thermo", tank: "Tank", battery: "Battery", pulse: "Pulse", air: "Air",
  "vertical-bars": "Barres verticales", "horizontal-bars": "Barres horizontales",
  graduated: "Graduée", "vertical-slider": "Slider vertical", "horizontal-slider": "Slider horizontal",
  auto: "Automatique", "5":"5 minutes", "15":"15 minutes", "30":"30 minutes",
  "60":"1 heure", "120":"2 heures", "240":"4 heures",
  "mean-values":"Moyenne", minimum:"Minimum", maximum:"Maximum", "last-value":"Dernière valeur", "sum-values":"Somme",
};

export const formatted = (value: Value | undefined, def: Definition): string => {
  if (value === undefined) return "";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return Object.entries(value).map(([key, item]) => `${key} = ${item}`).join("\n");
  if (def.type === "enum") return choiceNames[String(value)] ?? String(value);
  return `${value}${def.type === "number" && def.suffix ? ` ${def.suffix}` : ""}`;
};

export interface Control {
  id: string;
  def: Definition;
  entry?: Entry;
  inherited: string;
  raw?: string;
  dashboard: boolean;
  description?: string;
  resettable?: boolean;
  dashboards: [string, string][];
  sensors: [string, string][];
  set(value: Value | undefined, apply?: Application): void;
  invalid(raw: string): void;
}

function parse(def: Definition, raw: string): Value | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  if (def.type === "number") return Number(value);
  if (def.type === "length") return value.endsWith("px") ? value : `${value}px`;
  if (def.type === "icons" || def.type === "colors") {
    const entries = value.split("\n").map((line) => line.split("=").map((part) => part.trim()));
    if (entries.some((line) => line.length !== 2 || !line[0] || !line[1]) || new Set(entries.map((line) => line[0])).size !== entries.length) return "";
    return Object.fromEntries(entries);
  }
  return value;
}

function inputValue(control: Control): string {
  const value = control.entry?.value;
  if (control.raw !== undefined) return control.raw;
  if (value === undefined) return "";
  return control.def.type === "length" ? String(value).replace(/px$/, "") :
    control.def.type === "number" || control.def.type === "enum" ? String(value) : formatted(value, control.def);
}

function pickerValue(value: string): string | undefined {
  const digits = displayColor(value)?.slice(1);
  if (!digits) return undefined;
  if (digits.length === 3 || digits.length === 4) return "#" + [...digits.slice(0, 3)].map((digit) => digit.repeat(2)).join("");
  if (digits.length === 6 || digits.length === 8) return "#" + digits.slice(0, 6);
  return undefined;
}

function inheritedInput(control: Control): string {
  const { def, inherited } = control;
  if (def.type === "color") return displayColor(inherited) ?? inherited;
  const suffix = def.type === "length" ? "px" : def.suffix;
  return suffix && inherited.endsWith(suffix) ? inherited.slice(0, -suffix.length).trim() : inherited;
}

function editor(control: Control): TemplateResult {
  const { id, def, entry } = control;
  const value = inputValue(control);
  const input = (event: Event) => {
    const node = event.target as HTMLInputElement;
    const parsed = parse(def, node.value);
    if (node.validity.badInput || (parsed !== undefined && !validValue(def, parsed))) control.invalid(node.value);
    else control.set(parsed);
  };
  if (["dialog.blur", "dialog.brightness", "dialog.surfaceBlur"].includes(id) &&
    (entry || validValue(def, parse(def, inheritedInput(control))))) {
    const amount = Number(entry ? value : inheritedInput(control));
    const suffix = def.type === "length" ? "px" : "%";
    return html`<div class="range-line">
      <input id=${id} type="range" min=${def.min!} max=${def.max!} step="any" .value=${live(String(amount))}
        aria-describedby=${`${id}-description`} aria-valuetext=${`${amount} ${suffix === "px" ? "pixels" : "%"}`}
        @input=${(event: Event) => {
          const next = (event.target as HTMLInputElement).valueAsNumber;
          control.set(parse(def, next.toFixed(2)));
        }}>
      <output for=${id}>${amount} ${suffix}</output>
    </div>`;
  }
  if (def.type === "boolean") {
    return html`<input class="switch" id=${id} type="checkbox" role="switch"
      aria-describedby=${control.description ? `${id}-description` : nothing}
      .checked=${live(entry ? entry.value === true : control.inherited === "Oui")}
      @change=${(event: Event) => control.set((event.target as HTMLInputElement).checked)}>`;
  }
  if (def.type === "enum") {
    const choices: [string, string][] = (def.choices ?? []).map((choice) => [
      choice, def.label === "Source jour et nuit" && choice === "sun" ? "Soleil (sun.sun)" :
        def.label === "Style des jauges" && choice === "sun" ? "Sun" : choiceNames[choice] ?? choice]);
    const selected = entry ? String(entry.value) : "";
    return html`<select id=${id} .value=${live(selected)}
      aria-describedby=${control.description ? `${id}-description` : nothing} @change=${(event: Event) => {
      const next = (event.target as HTMLSelectElement).value;
      control.set(next === "" ? undefined : next);
    }} title=${!entry ? control.inherited : nothing}><option value="" ?selected=${selected === ""}>Hérité · ${control.inherited || "Natif"}</option>${choices.map(([key, label]) => html`<option value=${key} ?selected=${key === selected}>${label}</option>`)}</select>`;
  }
  if (def.type === "dashboards") {
    const selected = Array.isArray(entry?.value) ? entry.value : [];
    return html`<div id=${id} role="group" aria-labelledby=${`${id}-label`} class="dashboard-checks">
      ${!entry ? html`<button type="button" @click=${() => control.set([])}>Choisir des dashboards</button>` :
        control.dashboards.map(([key, label]) => html`<label class="check"><input type="checkbox" .checked=${selected.includes(key)} @change=${(event: Event) => {
          const on = (event.target as HTMLInputElement).checked;
          control.set(on ? [...selected, key] : selected.filter((item) => item !== key));
        }}>${label}</label>`)}
    </div>`;
  }
  if (def.type === "icons" || def.type === "colors") {
    return html`<textarea id=${id} rows="3" .value=${live(value)} @input=${input}
      placeholder=${def.type === "icons" ? "lovelace = mdi:view-dashboard" : "sensor.temperature = #2d99ac"}
      aria-invalid=${control.raw !== undefined ? "true" : "false"}></textarea><small>Une ligne par identifiant, au format « identifiant = valeur ».</small>`;
  }
  const suffix = def.type === "length" ? "px" : def.suffix;
  const color = def.type === "color" ? pickerValue(value) ?? pickerValue(control.inherited) : undefined;
  return html`<div class="input-line">
    ${def.type === "color" ? html`<span class=${color ? "color-choice" : "color-choice unresolved"}
      title=${color ? nothing : "Couleur native selon le composant · choisir une couleur"}>
      ${!color ? html`<span aria-hidden="true">?</span>` : nothing}
      <input class="color" type="color" aria-label=${`Sélecteur · ${def.label}`}
        .value=${color ?? "#000000"}
        @input=${(event: Event) => control.set((event.target as HTMLInputElement).value)}>
    </span>` : nothing}
    <input id=${id} type=${def.type === "time" ? "time" : def.type === "number" || def.type === "length" ? "number" : "text"}
      .value=${live(value)} @input=${input} min=${def.min ?? nothing} max=${def.max ?? nothing} step="any"
      list=${def.type === "sensor" ? `${id}-sensors` : nothing} spellcheck="false"
      placeholder=${inheritedInput(control) || (def.type === "color" ? "Natif" : def.type === "image" ? "/local/image.jpg" : "Natif")}
      aria-describedby=${control.description ? `${id}-description` : nothing}
      aria-invalid=${control.raw !== undefined ? "true" : "false"}>
    ${suffix ? html`<span class="muted">${suffix}</span>` : nothing}
    ${def.type === "sensor" ? html`<datalist id=${`${id}-sensors`}>${control.sensors.map(([key, label]) =>
      html`<option value=${key} label=${label}></option>`)}</datalist>` : nothing}
  </div>`;
}

export function controlRow(control: Control): TemplateResult {
  const { id, def, entry, dashboard, description } = control;
  return html`<div class="setting ${def.type === "boolean" ? "toggle-row" : ""}">
    <div class="setting-name">
      <label id=${`${id}-label`} for=${id}>${def.label}</label>
      ${description ? html`<small id=${`${id}-description`}>${description}</small>` : nothing}
    </div>
    <div class="setting-input">
      ${editor(control)}
      ${!entry && control.raw === undefined ? html`<small class="muted inherited-value">Hérité${!control.inherited ? " · Selon le composant ou la configuration HA" : ""}</small>` : nothing}
      ${control.raw !== undefined ? html`<small class="error" role="status">Valeur invalide.</small>` : nothing}
    </div>
    <div class="setting-tools">
      ${entry || control.resettable || control.raw !== undefined ? html`<button class="reset-one icon-button" type="button" aria-label=${`Réinitialiser · ${def.label}`}
        title="Réinitialiser" @click=${() => control.set(undefined)}>
        <ha-icon .icon=${"mdi:undo-variant"} aria-hidden="true"></ha-icon>
      </button>` : nothing}
      ${entry && !dashboard && !def.application && !def.interfaceWide && !def.device ? html`<details class="setting-scope">
        <summary title=${entry.apply === "frontend" ? "Tout Home Assistant" : "Dashboards"}
          aria-label=${`Portée · ${def.label}`}><ha-icon .icon=${"mdi:target"} aria-hidden="true"></ha-icon></summary>
        <select class="apply" aria-label=${`Application · ${def.label}`} .value=${live(entry.apply)}
          @change=${(event: Event) => control.set(entry.value, (event.target as HTMLSelectElement).value as Application)}>
          <option value="dashboards" ?selected=${entry.apply === "dashboards"}>Dashboards</option>
          <option value="frontend" ?selected=${entry.apply === "frontend"}>Tout Home Assistant</option>
        </select>
      </details>` : nothing}
    </div>
  </div>`;
}
