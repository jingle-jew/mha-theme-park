import { html, nothing, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { type Application, type Definition, type Entry, type Value, validValue } from "../registry";

export const choiceNames: Record<string, string> = {
  native: "Natif", outline: "Contour", filled: "Rempli", soft: "Soft", none: "Aucun", lifted: "Marquée",
  underline: "Souligné", pills: "Pills remplies", hidden: "Masqué", name: "Nom", icon: "Icône",
  both: "Nom et icône", solid: "Couleur unie", gradient: "Dégradé", image: "Image", button: "Bouton de retour",
  ha: "Home Assistant", system: "Appareil", schedule: "Horaires", sun: "Sun", light: "Clair", dark: "Sombre",
  classic: "Classic", glow: "Glow", minimal: "Minimal", step: "Step", bars: "Bars", columns: "Columns",
  band: "Band", ticks: "Ticks", dial: "Dial", ring: "Ring", ruler: "Ruler", liquid: "Liquid",
  thermo: "Thermo", tank: "Tank", battery: "Battery", pulse: "Pulse", air: "Air",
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
  const digits = value.match(/^#([a-f0-9]{3,8})$/i)?.[1];
  if (!digits) return undefined;
  if (digits.length === 3 || digits.length === 4) return "#" + [...digits.slice(0, 3)].map((digit) => digit.repeat(2)).join("");
  if (digits.length === 6 || digits.length === 8) return "#" + digits.slice(0, 6);
  return undefined;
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
  if (def.type === "enum" || def.type === "boolean") {
    const choices: [string, string][] = def.type === "boolean" ? [["true", "Oui"], ["false", "Non"]] :
      (def.choices ?? []).map((choice) => [choice, def.label === "Source jour et nuit" && choice === "sun" ? "Soleil (sun.sun)" :
        def.label === "Style des jauges" && choice === "sun" ? "Sun" : choiceNames[choice] ?? choice]);
    const selected = entry ? String(entry.value) : "";
    return html`<select id=${id} .value=${live(selected)} @change=${(event: Event) => {
      const next = (event.target as HTMLSelectElement).value;
      control.set(next === "" ? undefined : def.type === "boolean" ? next === "true" : next);
    }}><option value="" ?selected=${selected === ""}>Hérité</option>${choices.map(([key, label]) => html`<option value=${key} ?selected=${key === selected}>${label}</option>`)}</select>`;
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
  return html`<div class="input-line">
    ${def.type === "color" ? html`<input class="color" type="color" aria-label=${`Sélecteur · ${def.label}`}
      .value=${pickerValue(value) ?? pickerValue(control.inherited) ?? "#1688b3"}
      @input=${(event: Event) => control.set((event.target as HTMLInputElement).value)}>` : nothing}
    <input id=${id} type=${def.type === "time" ? "time" : def.type === "number" || def.type === "length" ? "number" : "text"}
      .value=${live(value)} @input=${input} min=${def.min ?? nothing} max=${def.max ?? nothing} step="any"
      list=${def.type === "sensor" ? `${id}-sensors` : nothing} spellcheck="false"
      placeholder=${def.type === "color" ? "Hérité · #rrggbb ou transparent" : def.type === "image" ? "/local/image.jpg ou https://…" : "Hérité"}
      aria-invalid=${control.raw !== undefined ? "true" : "false"}>
    ${suffix ? html`<span class="muted">${suffix}</span>` : nothing}
    ${def.type === "sensor" ? html`<datalist id=${`${id}-sensors`}>${control.sensors.map(([key, label]) =>
      html`<option value=${key} label=${label}></option>`)}</datalist>` : nothing}
  </div>`;
}

export function controlRow(control: Control): TemplateResult {
  const { id, def, inherited, entry, dashboard } = control;
  return html`<div class="setting">
    <div class="setting-name">
      <label id=${`${id}-label`} for=${id}>${def.label}</label>
      <small>${inherited ? `Hérité · ${inherited}` : "Hérité de Home Assistant"}</small>
    </div>
    <div class="setting-input">
      ${editor(control)}
      ${control.raw !== undefined ? html`<small class="error" role="status">Valeur invalide.</small>` : nothing}
      ${entry && !dashboard && !def.application && !def.device ? html`<select class="apply" aria-label=${`Application · ${def.label}`}
        .value=${live(entry.apply)} @change=${(event: Event) => control.set(entry.value, (event.target as HTMLSelectElement).value as Application)}>
        <option value="dashboards" ?selected=${entry.apply === "dashboards"}>Dashboards</option><option value="frontend" ?selected=${entry.apply === "frontend"}>Tout Home Assistant</option>
      </select>` : nothing}
    </div>
    ${entry || control.raw !== undefined ? html`<button class="reset-one" type="button" aria-label=${`Réinitialiser · ${def.label}`}
      title="Réinitialiser" @click=${() => control.set(undefined)}>↺</button>` : nothing}
  </div>`;
}
