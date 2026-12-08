import { text, t, normalizeLanguage, getLanguage } from "../i18n";
import type { Values } from "../registry";
import { barPlan, type BarContext } from "./bar-aggregation";

type Series = Record<string, unknown>;
type Point = [number, number | null];
const methods: Record<string,string> = {
  "mean-values":"Moyenne", minimum:"Minimum", maximum:"Maximum",
  "last-value":"Dernière moyenne", "sum-values":"Somme des moyennes",
};

/** Strictly recognize the statistics band used by HA's more-info sensor history.
 * Never interpret arbitrary stacked charts as min/max statistics. */
/** A min/mean/max band is one measured quantity, not three independent
 * series. Only use this for a verified HA more-info statistics host. */
export function isSingleStatisticBand(series:Series[]):boolean{
  if(series.length<2||series.length>3||series.some(s=>s.type!=="line"||typeof s.id!=="string"))return false;
  const ids=series.map(s=>String(s.id));
  const base=ids[0]!.replace(/-(min|mean|max)$/,"");
  if(new Set(ids).size!==ids.length||!ids.every(id=>["-min","-mean","-max"].some(suffix=>id===base+suffix)))return false;
  return series.filter(s=>s.stack==="band-"+base).length===2&&series.every(s=>!s.stack||s.stack==="band-"+base);
}

export function moreInfoBand(series: Series[], values: Values, context: BarContext) {
  if (series.length !== 3 || series.some(s=>s.type!=="line" || !Array.isArray(s.data))) return;
  const mean = series.findIndex(s=>typeof s.id==="string" && s.id.endsWith("-mean"));
  if(mean<0)return;
  const base=String(series[mean]!.id).slice(0,-5);
  const low=series.findIndex(s=>s.id===base+"-min");
  const high=series.findIndex(s=>s.id===base+"-max");
  if(low<0||high<0||series[low]!.stack!=="band-"+base||series[high]!.stack!==series[low]!.stack||series[mean]!.stack)return;
  const method=String(values["charts.barMethod"]??"mean-values");
  const chosen=method==="minimum"?low:method==="maximum"?high:mean;
  const points:Point[]=[];
  for(const p of series[chosen]!.data as unknown[]){
    if(!Array.isArray(p)||p.length!==(chosen===high?3:2)||typeof p[0]!=="number")return;
    const v=p[chosen===high?2:1];
    if(v!==null&&(typeof v!=="number"||!Number.isFinite(v)))return;
    // The final live point can repeat the last statistics timestamp.
    if(points.length&&points[points.length-1]![0]===p[0])points.pop();
    points.push([p[0],v]);
  }
  const clean:Series={...series[mean]!,data:points,name:text(methods[method]??methods["mean-values"]!)};
  const plan=barPlan([clean],values,context);
  if(!plan)return;
  return {series:clean,plan,originalIndex:mean};
}

export function isMoreInfoStatistics(element: HTMLElement): boolean {
  let parent=(element.getRootNode() as ShadowRoot).host;
  if(parent?.localName!=="statistics-chart")return false;
  while(parent){
    if(parent.localName==="ha-more-info-dialog")return true;
    parent=(parent.getRootNode() as ShadowRoot).host;
  }
  return false;
}

export function aggregationLabel(minutes: number, language: string): string {
  const unit = minutes % 1440 === 0 ? "day" : minutes % 60 === 0 ? "hour" : "minute";
  const amount = minutes / (unit === "day" ? 1440 : unit === "hour" ? 60 : 1);
  const duration = new Intl.NumberFormat(normalizeLanguage(language), {style:"unit",unit,unitDisplay:"long"}).format(amount);
  return t("ui.aggregated_over",{},normalizeLanguage(language))+" "+duration;
}

/** Keep HA's own Lit text node intact; only hide its label while MHA
 * actually supplies aggregated statistics. No patch to HA localization. */
export class MoreInfoAggregationLabel {
  #history?: HTMLElement & {hass?: {locale?: {language?: string}}};
  #observer?: MutationObserver;
  #style?: HTMLStyleElement;
  #label?: HTMLDivElement;
  #minutes?: number;
  constructor(host: HTMLElement) {
    let parent=(host.getRootNode() as ShadowRoot).host;
    while(parent && parent.localName!=="ha-more-info-history") parent=(parent.getRootNode() as ShadowRoot).host;
    if(parent instanceof HTMLElement && isMoreInfoStatistics(host)) this.#history=parent;
  }
  update(minutes?: number): void {
    if (!minutes) { this.clear(); return; }
    const root=this.#history?.shadowRoot;
    if(!root)return;
    this.#minutes=minutes;
    if(!this.#observer) {
      this.#observer=new MutationObserver(()=>this.#render());
      this.#observer.observe(root,{childList:true,subtree:true,characterData:true});
    }
    this.#render();
  }
  #render(): void {
    const root=this.#history?.shadowRoot;
    if(!root||!this.#minutes)return;
    const native=root.querySelector(".header > div > .header-secondary:not([data-mha-aggregation])");
    if(!native){this.#label?.remove();this.#style?.remove();return;}
    this.#style??=document.createElement("style");
    this.#style.dataset.mhaOwned="";
    this.#style.textContent ||= ".header > div > .header-secondary:not([data-mha-aggregation]){display:none!important}";
    this.#label??=document.createElement("div");
    this.#label.className="header-secondary";
    this.#label.dataset.mhaAggregation="";
    this.#label.dataset.mhaOwned="";
    const value=aggregationLabel(this.#minutes,this.#history?.hass?.locale?.language??getLanguage());
    if(this.#label.textContent!==value)this.#label.textContent=value;
    if(native.nextElementSibling!==this.#label)native.after(this.#label);
    if(this.#style.parentNode!==root)root.append(this.#style);
  }
  clear():void {
    this.#observer?.disconnect();this.#observer=undefined;
    this.#label?.remove();this.#style?.remove();this.#minutes=undefined;
  }
}
