import { html, nothing, noChange, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { ref } from "lit/directives/ref.js";
import type { Hass } from "../../ha";
import type { NativeCompatibility, SelectorKind } from "./compatibility";
import { booleanValue, checkedValue, detailValue, fieldValue, textFieldValue, numberValue, rgbValue, stringValue, valueHandler, type Decoder } from "./events";

export interface Field<T> {
  id: string;
  label: string;
  value: T;
  disabled?: boolean;
  description?: string;
  changed(value: T): void;
}
export interface InputField extends Field<string> {
  type?: "text" | "number" | "color";
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  invalid?: boolean;
  inputmode?: "decimal" | "numeric" | "text";
  suffix?: string;
  commitOnChange?: boolean;
}
export type Choice = { value: string; label: string };
type SliderField = Field<number> & { min: number; max: number; step?: number; tooltip?: boolean };

export function input(ui: NativeCompatibility, field: InputField): TemplateResult {
  const change = valueHandler(field.value, stringValue, textFieldValue, field.changed, field.disabled);
  // Unlike live(), Lit's normal property binding does not write the same
  // model value back on every render. Keep uncommitted native text and its
  // selection intact while HA state/preview updates rerender the editor.
  return ui.available("ha-input") ? html`
    <ha-input id=${field.id} .accessibleLabel=${field.label} .type=${field.type ?? "text"} .value=${field.value}
      .placeholder=${field.placeholder ?? ""} .min=${field.min} .max=${field.max}
      .step=${field.step ?? "any"} .inputmode=${field.inputmode ?? ""} .inputSuffix=${field.suffix ?? ""} .spellcheck=${false} .disabled=${!!field.disabled} .invalid=${!!field.invalid}
      aria-describedby=${field.description ? field.id+"-description" : nothing}
      @input=${field.commitOnChange ? nothing : change} @change=${field.commitOnChange ? change : nothing}
      @focusout=${field.commitOnChange ? change : nothing}></ha-input>` : html`
    <input aria-label=${field.label} id=${field.id} type=${field.type ?? "text"} .value=${field.value}
      placeholder=${field.placeholder ?? ""} min=${field.min ?? nothing} max=${field.max ?? nothing}
      step=${field.step ?? "any"} inputmode=${field.inputmode ?? nothing} ?disabled=${field.disabled} aria-invalid=${!!field.invalid}
      aria-describedby=${field.description ? field.id+"-description" : nothing} @input=${field.commitOnChange ? nothing : change} @change=${field.commitOnChange ? change : nothing}
      @focusout=${field.commitOnChange ? change : nothing}>`;
}

export function select(ui: NativeCompatibility, field: Field<string> & { choices: readonly Choice[] }): TemplateResult {
  const decode: Decoder<string> = value => typeof value === "string" && field.choices.some(option => option.value === value) ? value : undefined;
  const native = ui.available("ha-select");
  const change = valueHandler(field.value, decode, native ? detailValue : fieldValue, field.changed, field.disabled);
  return native ? html`<ha-select id=${field.id} .label=${field.label} .options=${field.choices}
    .value=${live(field.value)} .disabled=${!!field.disabled} @selected=${change}></ha-select>` :
    html`<label for=${field.id}>${field.label}</label><select id=${field.id} .value=${live(field.value)} ?disabled=${field.disabled} @change=${change}>
      ${field.choices.map(option=>html`<option value=${option.value} ?selected=${option.value===field.value}>${option.label}</option>`)}
    </select>`;
}

export function toggle(ui: NativeCompatibility, field: Field<boolean>, checkbox = false): TemplateResult {
  const change = valueHandler(field.value, booleanValue, checkedValue, field.changed, field.disabled);
  if (checkbox && ui.available("ha-checkbox")) return html`<ha-checkbox id=${field.id} .checked=${live(field.value)} .disabled=${!!field.disabled}
    .accessibleLabel=${field.label} @change=${change}>${field.label}</ha-checkbox>`;
  if (!checkbox && ui.available("ha-switch")) return html`<ha-switch id=${field.id} .checked=${live(field.value)} .disabled=${!!field.disabled}
    .accessibleLabel=${field.label} @change=${change}></ha-switch>`;
  return html`<input aria-label=${field.label} id=${field.id} type="checkbox" role=${checkbox ? "checkbox" : "switch"}
    .checked=${live(field.value)} ?disabled=${field.disabled} @change=${change}>`;
}

export function slider(ui: NativeCompatibility, field: SliderField): TemplateResult {
  const native = ui.available("ha-slider");
  const decode: Decoder<number> = value => {
    const n = numberValue(value);
    return n !== undefined && n >= field.min && n <= field.max ? n : undefined;
  };
  const change = valueHandler(field.value, decode, native ? fieldValue : event => (event.currentTarget as HTMLInputElement).valueAsNumber, field.changed, field.disabled);
  return native ? html`<ha-slider id=${field.id} .value=${live(field.value)} .min=${field.min} .max=${field.max}
    .step=${field.step ?? 1} .disabled=${!!field.disabled} .accessibleLabel=${field.label} .withTooltip=${field.tooltip ?? true} @input=${change}></ha-slider>` :
    html`<label for=${field.id}>${field.label}</label><input id=${field.id} type="range" .value=${live(String(field.value))}
      min=${field.min} max=${field.max} step=${field.step ?? 1} ?disabled=${field.disabled} @input=${change}>`;
}

/** The caller provides a local fallback for the same data contract.
 *  HA itself lazy-loads the selector; never import a hashed frontend chunk. */
function selector<T>(ui: NativeCompatibility, hass: Hass | undefined, kind: SelectorKind, config: Record<string, unknown>, field: Field<T>, decode: Decoder<T>, fallback: () => TemplateResult, inlineLabel = false): TemplateResult {
  if (!hass || ui.selector(kind) === "fallback") return fallback();
  const change = valueHandler(field.value, decode, detailValue, field.changed, field.disabled);
  return html`<ha-selector id=${field.id} .hass=${hass} .selector=${{[kind]:config}} .value=${live(field.value)}
    .required=${kind==="icon"?false:noChange} .label=${field.label} .placeholder=${inlineLabel?field.label:undefined} .disabled=${!!field.disabled}
    ${ref(inlineLabel?inlineEntityLabel:ignoreRef)} @value-changed=${change}></ha-selector>`;
}

const ignoreRef = () => undefined;

/** HA entity-picker sets useTopLabel on its generic picker by default.
 * Opt into the native picker-field's integrated overline instead, only for
 * the explicitly requested field. Wait for HA's lazy selector registration. */
function inlineEntityLabel(element: Element | undefined): void {
  if (!element) return;
  let remaining=100;
  const apply=()=>{
    if(!element.isConnected)return;
    const selector=element.shadowRoot?.querySelector("ha-selector-entity");
    const picker=selector?.shadowRoot?.querySelector("ha-entity-picker");
    const generic=picker?.shadowRoot?.querySelector("ha-generic-picker") as (HTMLElement & {useTopLabel?:boolean})|null|undefined;
    if(generic&&typeof generic.useTopLabel==="boolean"){
      generic.useTopLabel=false;
      return;
    }
    if(--remaining>0)setTimeout(apply,50);
  };
  queueMicrotask(apply);
}

export function multiline(ui: NativeCompatibility, hass: Hass | undefined, field: Field<string>): TemplateResult {
  return selector(ui,hass,"text",{multiline:true},field,stringValue,()=>html`
    <label for=${field.id}>${field.label}</label><textarea id=${field.id} .value=${live(field.value)}
      ?disabled=${field.disabled} @input=${valueHandler(field.value,stringValue,fieldValue,field.changed,field.disabled)}></textarea>`);
}

export function time(ui: NativeCompatibility, hass: Hass | undefined, field: Field<string>): TemplateResult {
  const decode: Decoder<string> = value => value === "" ? "" : typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value) ? value.slice(0,5) : undefined;
  // HA's selector uses seconds, MHA stores HH:MM.
  const nativeField = {...field, value:field.value ? field.value+":00" : "", changed:(value:string)=>{const next=decode(value); if(next!==undefined && next!==field.value) field.changed(next);}};
  return selector(ui,hass,"time",{},nativeField,stringValue,()=>html`
    <label for=${field.id}>${field.label}</label><input id=${field.id} type="time" .value=${live(field.value)}
    ?disabled=${field.disabled} @input=${valueHandler(field.value,decode,fieldValue,field.changed,field.disabled)}>`);
}

export type Rgb = [number, number, number];
export function rgb(ui: NativeCompatibility, hass: Hass | undefined, field: Field<Rgb>): TemplateResult {
  const hex = "#"+field.value.map(channel=>channel.toString(16).padStart(2,"0")).join("");
  return selector(ui,hass,"color_rgb",{},field,rgbValue,()=>html`<label for=${field.id}>${field.label}</label><input
    id=${field.id} type="color" .value=${live(hex)} ?disabled=${field.disabled}
    @input=${valueHandler(field.value, value => typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value)
      ? rgbValue([1,3,5].map(i=>parseInt(value.slice(i,i+2),16))) : undefined,fieldValue,field.changed,field.disabled)}>`);
}

export function entity(ui: NativeCompatibility, hass: Hass | undefined, field: Field<string>, domain?: string, inlineLabel = false): TemplateResult {
  return selector(ui,hass,"entity",domain ? {filter:[{domain}]} : {},field,stringValue,()=>html`${inlineLabel?html`<label for=${field.id}>${field.label}</label>`:nothing}${input(ui,field)}`,inlineLabel);
}

export function icon(ui: NativeCompatibility, hass: Hass | undefined, field: Field<string>): TemplateResult {
  return selector(ui,hass,"icon",{},field,value=>value == null ? "" : stringValue(value),()=>input(ui,{...field,commitOnChange:true}));
}

export function button(ui: NativeCompatibility, label: string, clicked: () => void, disabled = false, primary = false): TemplateResult {
  const click = () => { if (!disabled) clicked(); };
  return ui.available("ha-button") ? html`<ha-button .disabled=${disabled} .variant=${primary?"brand":"neutral"} .appearance=${primary?"accent":"outlined"} @click=${click}>${label}</ha-button>` :
    html`<button type="button" ?disabled=${disabled} @click=${click}>${label}</button>`;
}

/** Quiet filled brand actions, matching HA settings-card footers. */
export function cardAction(ui: NativeCompatibility, label:string, clicked:()=>void, disabled=false):TemplateResult {
  const click=()=>{if(!disabled)clicked();};
  return ui.available("ha-button") ? html`<ha-button .disabled=${disabled} variant="brand" appearance="filled" @click=${click}>${label}</ha-button>` :
    html`<button type="button" ?disabled=${disabled} @click=${click}>${label}</button>`;
}

export function presetButton(ui: NativeCompatibility, label:string, content:TemplateResult, active:boolean, clicked:()=>void, cssClass="preset"):TemplateResult {
  return ui.available("ha-button") ? html`<ha-button class=${cssClass} data-selected=${String(active)} .accessibleLabel=${label} .ariaPressed=${active?"true":"false"} appearance="plain" variant="neutral" @click=${clicked}>${content}</ha-button>` :
    html`<button type="button" class=${cssClass} aria-label=${label} aria-pressed=${active} @click=${clicked}>${content}</button>`;
}
export function iconButton(ui: NativeCompatibility,label:string,icon:string,clicked:()=>void):TemplateResult {
  const glyph=html`<ha-icon .icon=${icon} aria-hidden="true"></ha-icon>`;
  return ui.available("ha-icon-button") ? html`<ha-icon-button .label=${label} @click=${clicked}>${glyph}</ha-icon-button>` :
    html`<button type="button" class="icon-button" aria-label=${label} @click=${clicked}>${glyph}</button>`;
}
