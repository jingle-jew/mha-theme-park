import { t, text, settingLabel } from "../i18n";
import { html, nothing, type TemplateResult } from "lit";
import type { Hass } from "../ha";
import type { NativeCompatibility } from "./native/compatibility";
import { input, select, toggle, slider, multiline, time, entity, button } from "./native/controls";
import "./native/image-upload";
import { displayColor } from "./color";
import { styleMap } from "lit/directives/style-map.js";
import { visualRange } from "./visual-values";
import { mixedValue } from "../adapters/visual-inheritance";
import { type Definition, type Entry, type Value, validValue } from "../registry";

export const choiceNames: Record<string, string> = {
  graphite:"Graphite",pastel:"Pastel",forest:"Forêt",ocean:"Océan",cream:"Crème",sunset:"Coucher de soleil",
  original:"Original",mha:"Palette MHA automatique",custom:"Personnalisé",
  top:"Haut",center:"Centre",bottom:"Bas","12":"12 h","24":"24 h",
  left: "Gauche", right: "Droite", native: "Natif", outline: "Contour", filled: "Rempli", soft: "Soft", none: "Aucun", lifted: "Marquée", "neumorphism-in": "Neumorphism In", "neumorphism-out": "Neumorphism Out",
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
  openColor?: () => void;
  imageScope?: string;
  setImage?: (value:string|undefined,uploaded?:boolean)=>void;
  id: string;
  def: Definition;
  entry?: Entry;
  inherited: string;
  raw?: string;
  description?: string;
  label?: string;
  resettable?: boolean;
  dashboards: [string, string][];
  set(value: Value | undefined): void;
  invalid(raw: string): void;
}

function parse(def: Definition, raw: string): Value | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  if (def.type === "number") return Number(value);
  if (def.type === "length") return value.endsWith("px") ? value : `${value}px`;
  if (def.type === "names" || def.type === "icons" || def.type === "colors") {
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
  const field={id,label:settingLabel(id,def.label),value,changed,description:control.description};
  if ((def.type === "length" || def.type === "number") && def.min !== undefined && def.max !== undefined) {
    const range = visualRange(id, def, entry?.value ?? control.inherited);
    return html`<div class="range-line">${slider(ui,{...field,value:range.value,min:range.min,max:range.max,step:range.step,changed:next=>control.set(range.store(next))})}
      <output>${!entry&&!range.known?"—":range.display}${range.known&&range.suffix?" "+range.suffix:""}</output></div>`;
  }
  if(def.type==="image") return html`<mha-image-upload id=${id} .hass=${hass} .value=${String(entry?.value??"")} .inherited=${control.inherited} .scope=${control.imageScope??id} .changed=${control.setImage}></mha-image-upload>`;
  if (def.type === "color") {
    const color = displayColor(value || control.inherited);
    return html`<button type="button" id=${id} class="visual-color-swatch" aria-label=${settingLabel(id,def.label)}
      title=${settingLabel(id,def.label)} @click=${control.openColor}>
      <span style=${styleMap({backgroundColor:color??"transparent"})}></span>
      ${!color?html`<ha-icon .icon=${"mdi:palette-outline"}></ha-icon>`:nothing}
    </button>`;
  }
  if(def.type==="boolean"){
    if(!entry&&control.inherited!=="Oui"&&control.inherited!=="Non")
      return select(ui,{...field,value:"__mha_inherited__",choices:[{value:"__mha_inherited__",label:control.inherited===mixedValue?text(mixedValue):t("ui.undetermined")},{value:"true",label:t("ui.enabled")},{value:"false",label:t("ui.disabled")}],changed:next=>control.set(next==="__mha_inherited__"?undefined:next==="true")});
    return toggle(ui,{...field,value:entry?entry.value===true:control.inherited==="Oui",changed:next=>control.set(next)});
  }
  if(def.type==="enum") {
    const explicitParent=id==="background.kind"||id==="screensaver.kind"||id==="screensaver.backgroundMode"||id==="screensaver.gradientSource"||id==="screensaver.clockColorSource";
    const defaultLabel=entry?t("ui.default"):explicitParent&&control.inherited?(t("ui.inherited")+" ")+text(control.inherited):text(control.inherited)||t("ui.undetermined");
    const choices=[{value:"__mha_inherited__",label:defaultLabel},...(def.choices??[])
      .map(choice=>({value:choice,label:def.label==="Source jour et nuit"&&choice==="sun"?t("ui.sun_sun_sun"):text(choiceNames[choice]??choice)}))
      .filter(choice=>!!entry||choice.label!==defaultLabel)];
    return select(ui,{...field,value:entry?value:"__mha_inherited__",choices,changed:next=>control.set(next==="__mha_inherited__"?undefined:next)});
  }
  if(def.type==="dashboards") {
    const selected=Array.isArray(entry?.value)?entry.value:[];
    return html`<div id=${id} role="group" aria-labelledby=${id+"-label"} class="dashboard-checks">
      ${!entry?button(ui,t("ui.choose_dashboards"),()=>control.set([])):control.dashboards.map(([key,label])=>toggle(ui,{id:id+"-"+key,label,value:selected.includes(key),changed:on=>control.set(on?[...selected,key]:selected.filter(item=>item!==key))},true))}
    </div>`;
  }
  if(def.type==="names"||def.type==="icons"||def.type==="colors") return html`${multiline(ui,hass,field)}<small>${t("ui.one_line_per_identifier_in_the_format_identifier_value")}</small>`;
  if(def.type==="time") return time(ui,hass,field);
  if(def.type==="sensor"||def.type==="weather") return entity(ui,hass,field,def.type==="weather"?"weather":"binary_sensor",def.type==="weather");
  return input(ui,{...field,type:"text",commitOnChange:true,invalid:control.raw!==undefined,placeholder:inheritedInput(control)||t("ui.native")});
}

export function controlRow(control: Control): TemplateResult {
  const { id, def, description, ui } = control;
  const unresolvedBoolean=def.type==="boolean"&&!control.entry&&control.inherited!=="Oui"&&control.inherited!=="Non";
  const mixed=!control.entry&&control.inherited===mixedValue;
  const numeric=(def.type==="length"||def.type==="number")&&def.min!==undefined&&def.max!==undefined;
  const unknown=!control.entry&&!mixed&&(!control.inherited||numeric&&!visualRange(id,def,control.inherited).known);
  const state=control.entry?"override":mixed?"mixed":unknown?"unknown":"inherited";
  // Long value editors need their own line. Keep compact settings beside
  // their heading on every viewport, independent of the HA narrow flag.
  const stacked = ["text","image","icons","colors","dashboards","sensor","weather"].includes(def.type) ||
    (def.type === "enum" && (def.choices ?? []).some(choice => text(choiceNames[choice] ?? choice).length > 20));
  const label=def.type==="weather"?nothing:html`<span id=${id+"-label"} slot="heading">${control.label??(def.type==="image"?t("ui.background_image"):settingLabel(id,def.label))}</span>`;
  const desc=description||unknown||mixed?html`<small id=${id+"-description"} slot="description">${description}${description&&(unknown||mixed)?" · ":""}${mixed?t("ui.varies_by_component"):unknown?control.inherited?(t("ui.native_value_cannot_be_represented")+" ")+text(control.inherited):t("ui.native_value_undetermined"):""}</small>`:nothing;
  const content=html`<div class="native-setting-content">
    <div class="setting-input">
      ${editor(control)}
      ${control.raw!==undefined?html`<small class="error" role="status">${t("ui.invalid_value")}</small>`:nothing}
    </div>
  </div>`;
  if(def.type==="weather")return html`<div class="native-setting" data-setting=${id} data-inheritance=${state} data-control-type=${def.type} data-layout="stacked">${content}</div>`;
  return ui.available("ha-settings-row")?html`<ha-settings-row class="native-setting" data-setting=${id} data-inheritance=${state} data-control-type=${unresolvedBoolean?"enum":def.type} data-layout=${stacked?"stacked":"inline"} .wrapHeading=${true} .narrow=${stacked}>${label}${desc}${content}</ha-settings-row>`:
    html`<div class="native-setting fallback-setting" data-setting=${id} data-inheritance=${state} data-control-type=${unresolvedBoolean?"enum":def.type} data-layout=${stacked?"stacked":"inline"}><div>${label}${desc}</div>${content}</div>`;
}
