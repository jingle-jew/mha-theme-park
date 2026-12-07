import { html, nothing, type TemplateResult } from "lit";
import type { Hass } from "../ha";
import type { NativeCompatibility } from "./native/compatibility";
import { input, select, toggle, slider, multiline, time, entity, button, iconButton } from "./native/controls";
import { displayColor } from "./color";
import { parseHexColor, formatHexColor } from "./native/color-editor";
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
  ui: NativeCompatibility;
  hass?: Hass;
  narrow?: boolean;
  openColor?: () => void;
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
  const { id, def, entry, ui, hass } = control;
  const value = inputValue(control);
  const changed = (raw:string) => {
    const parsed = parse(def,raw);
    if (parsed !== undefined && !validValue(def,parsed)) control.invalid(raw);
    else control.set(parsed);
  };
  const field={id,label:def.label,value,changed,description:control.description};
  if (["dialog.blur", "dialog.brightness", "dialog.surfaceBlur"].includes(id) &&
      (entry || validValue(def, parse(def, inheritedInput(control))))) {
    const amount = Number(entry ? value : inheritedInput(control));
    return html`<div class="range-line">${slider(ui,{...field,value:amount,min:def.min!,max:def.max!,step:0.01,changed:next=>control.set(parse(def,next.toFixed(2)))})}
      <output>${amount} ${def.type==="length"?"px":"%"}</output></div>`;
  }
  if(def.type==="boolean") return toggle(ui,{...field,value:entry?entry.value===true:control.inherited==="Oui",changed:next=>control.set(next)});
  if(def.type==="enum") {
    const choices=[{value:"__mha_inherited__",label:"Hérité · "+(control.inherited||"Natif")},...(def.choices??[]).map(choice=>({value:choice,label:def.label==="Source jour et nuit"&&choice==="sun"?"Soleil (sun.sun)":choiceNames[choice]??choice}))];
    return select(ui,{...field,value:entry?value:"__mha_inherited__",choices,changed:next=>control.set(next==="__mha_inherited__"?undefined:next)});
  }
  if(def.type==="dashboards") {
    const selected=Array.isArray(entry?.value)?entry.value:[];
    return html`<div id=${id} role="group" aria-labelledby=${id+"-label"} class="dashboard-checks">
      ${!entry?button(ui,"Choisir des dashboards",()=>control.set([])):control.dashboards.map(([key,label])=>toggle(ui,{id:id+"-"+key,label,value:selected.includes(key),changed:on=>control.set(on?[...selected,key]:selected.filter(item=>item!==key))},true))}
    </div>`;
  }
  if(def.type==="icons"||def.type==="colors") return html`${multiline(ui,hass,field)}<small>Une ligne par identifiant, au format « identifiant = valeur ».</small>`;
  if(def.type==="time") return time(ui,hass,field);
  if(def.type==="sensor") return entity(ui,hass,field,"binary_sensor");
  const suffix=def.type==="length"?"px":def.suffix;
  const color=def.type==="color"?pickerValue(value)??pickerValue(control.inherited):undefined;
  return html`<div class="input-line">
    ${def.type==="color"?html`<span class="native-color-choice" title=${color??"Couleur native selon le composant"}>${input(ui,{id:id+"-color",label:"Sélecteur · "+def.label,type:"color",value:color??"#000000",changed:next=>{const channels=parseHexColor(next);const alpha=parseHexColor(value)?.alpha??255;if(channels)control.set(formatHexColor(channels.rgb,alpha));}})}${!color?html`<small>?</small>`:nothing}</span>`:nothing}
    ${input(ui,{...field,type:"text",inputmode:def.type==="number"||def.type==="length"?"decimal":"text",suffix,invalid:control.raw!==undefined,placeholder:inheritedInput(control)||(def.type==="color"?"Natif":def.type==="image"?"/local/image.jpg":"Natif")})}
    ${suffix&&!ui.available("ha-input")?html`<span class="muted">${suffix}</span>`:nothing}
  </div>`;
}

export function controlRow(control: Control): TemplateResult {
  const { id, def, entry, dashboard, description, ui } = control;
  const label=html`<span id=${id+"-label"} slot="heading">${def.label}</span>`;
  const desc=description?html`<small id=${id+"-description"} slot="description">${description}</small>`:nothing;
  const content=html`<div class="native-setting-content">
    <div class="setting-input">
      ${editor(control)}
      ${!entry&&control.raw===undefined?html`<small class="muted inherited-value">Hérité${!control.inherited?" · Selon le composant ou la configuration HA":""}</small>`:nothing}
      ${control.raw!==undefined?html`<small class="error" role="status">Valeur invalide.</small>`:nothing}
    </div>
    <div class="setting-tools">
      ${control.openColor?iconButton(ui,"Couleur avancée · "+def.label,"mdi:palette",control.openColor):nothing}
      ${entry||control.resettable||control.raw!==undefined?iconButton(ui,"Réinitialiser · "+def.label,"mdi:undo-variant",()=>control.set(undefined)):nothing}
      ${entry&&!dashboard&&!def.application&&!def.interfaceWide&&!def.device?html`<details class="setting-scope">
        <summary title=${entry.apply==="frontend"?"Tout Home Assistant":"Dashboards"} aria-label=${"Portée · "+def.label}><ha-icon .icon=${"mdi:target"} aria-hidden="true"></ha-icon></summary>
        <div class="native-apply">${select(ui,{id:id+"-apply",label:"Application · "+def.label,value:entry.apply,choices:[{value:"dashboards",label:"Dashboards"},{value:"frontend",label:"Tout Home Assistant"}],changed:next=>control.set(entry.value,next as Application)})}</div>
      </details>`:nothing}
    </div></div>`;
  return ui.available("ha-settings-row")?html`<ha-settings-row class="native-setting" data-setting=${id} .wrapHeading=${true} .narrow=${!!control.narrow}>${label}${desc}${content}</ha-settings-row>`:
    html`<div class="native-setting fallback-setting" data-setting=${id}><div>${label}${desc}</div>${content}</div>`;
}
