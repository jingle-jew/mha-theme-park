import type { Values } from "../registry";

interface Level { level: number; stroke: string }
interface GaugeHost extends HTMLElement {
  min: number; max: number; value: unknown; valueText?: string; label?: string;
  levels?: Level[]; needle?: boolean;
  updated?: (...args: unknown[]) => void;
}
const ns = "http://www.w3.org/2000/svg";
const get = (values: Values, key: string) => values["gauges." + key];
export const gaugeRequested = (values: Values) => Object.keys(values).some(key => key.startsWith("gauges."));
export function gaugeFraction(value: unknown, min: number, max: number): number | undefined {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "" ||
      !Number.isFinite(min) || !Number.isFinite(max) || min >= max) return;
  const number = Number(value);
  if (!Number.isFinite(number)) return;
  return Math.max(0, Math.min(1, (number - min) / (max - min)));
}
export function gaugeColor(value: number, levels: readonly Level[], fallback: string): string {
  let color = fallback;
  for (const level of [...levels].sort((a,b) => a.level - b.level)) {
    if (value >= level.level && typeof level.stroke === "string") color = level.stroke;
  }
  return color;
}
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: SVGElement): SVGElementTagNameMap[K] {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  parent.append(el); return el;
}
function label(parent: SVGElement, x: number, y: number, text: string, size: number, anchor = "middle") {
  const t = svg("text", { x,y,"text-anchor":anchor, "dominant-baseline":"middle", fill:"var(--primary-text-color)", "font-size":size },parent);
  t.textContent = text;
}
interface Binding { host: GaugeHost; style: HTMLStyleElement; graphic: SVGSVGElement; values: Values; signature: string; original: NonNullable<GaugeHost["updated"]>; patched: NonNullable<GaugeHost["updated"]>; descriptor?: PropertyDescriptor }
export class NativeGauges {
  #bindings = new Map<HTMLElement, Binding>();
  apply(elements: ReadonlySet<HTMLElement>, values: Values): { count: number; fallback: number } {
    const active = gaugeRequested(values);
    for (const [element,binding] of this.#bindings) if (!active || !elements.has(element) || !element.isConnected) this.#restore(binding);
    let count=0, fallback=0;
    if (!active) return {count,fallback};
    const filtered = Object.fromEntries(Object.entries(values).filter(([key])=>key.startsWith("gauges.")));
    const signature=JSON.stringify(filtered);
    for (const element of elements) {
      const host=element as GaugeHost;
      if (!host.shadowRoot?.querySelector("svg.gauge") || typeof host.updated!=="function" || gaugeFraction(host.value,host.min,host.max)===undefined) { fallback++; continue; }
      let binding=this.#bindings.get(host);
      if (!binding) {
        const style=document.createElement("style"); style.dataset.mhaOwned="";
        const graphic=document.createElementNS(ns,"svg"); graphic.dataset.mhaOwned=""; graphic.setAttribute("class","mha-gauge");
        const original=host.updated;
        const next:Binding={host,style,graphic,values:filtered,signature,original,descriptor:Object.getOwnPropertyDescriptor(host,"updated"),patched:(...args)=>{ original.apply(host,args); this.#paint(next); }};
        try {host.updated=next.patched; this.#bindings.set(host,next); binding=next; this.#paint(next);} catch { this.#restore(next); fallback++;continue; }
      } else if(binding.signature!==signature) {binding.values=filtered;binding.signature=signature;this.#paint(binding);}
      count++;
    }
    return {count,fallback};
  }
  #paint(binding:Binding):void {
    const {host,values,style,graphic}=binding;
    const root=host.shadowRoot;
    if(!root)return;
    const fraction=gaugeFraction(host.value,host.min,host.max);
    const kind=get(values,"style") ?? "native";
    const thickness=typeof get(values,"thickness")==="number" ? Number(get(values,"thickness")) : undefined;
    const color=typeof get(values,"color")==="string" ? String(get(values,"color")) : "var(--gauge-color,var(--primary-color))";
    const levels=get(values,"thresholdColors")===false ? [] : host.levels ?? [];
    const active=gaugeColor(Number(host.value),levels,color);
    const showBounds=get(values,"minMax")===true;
    const showTicks=get(values,"ticks")!==false;
    const native=kind==="native" || fraction===undefined;
    if(native){
      // Native geometry and native text are left intact.
      style.textContent=(thickness!==undefined ? ".levels-base,.level,.value{stroke-width:"+thickness+"px!important}" : "")+
        (get(values,"thresholdColors")===false || typeof get(values,"color")==="string" ? ".value{stroke:"+color+"!important}" : "")+
        ".mha-gauge{display:block;width:100%;height:20px;overflow:visible}";
      if(showBounds && fraction!==undefined){graphic.replaceChildren();graphic.setAttribute("viewBox","0 0 200 20");label(graphic,10,10,String(host.min),10,"start");label(graphic,190,10,String(host.max),10,"end");if(graphic.parentNode!==root)root.append(graphic);}
      else graphic.remove();
    }else{
      style.textContent="svg.gauge,svg.text{display:none!important}.mha-gauge{display:block;width:100%;height:auto;overflow:visible;pointer-events:none}";
      graphic.replaceChildren();graphic.setAttribute("viewBox","0 0 200 125");
      const value=(host.valueText ?? String(host.value)).replace(/&nbsp;/g,"\u00a0");
      graphic.setAttribute("role","img");graphic.setAttribute("aria-label",[host.label,value,host.min+" – "+host.max].filter(Boolean).join(", "));
      const track="var(--divider-color, #8885)";
      if(kind==="graduated"){
        const n=33, width=Math.max(2,Math.min(7,(thickness??12)/3));
        for(let i=0;i<n;i++){const f=i/(n-1), a=(135+270*f)*Math.PI/180; const r=47;const length=showTicks && i%8===0?15:10;
          svg("line",{x1:100+Math.cos(a)*(r-length),y1:60+Math.sin(a)*(r-length),x2:100+Math.cos(a)*r,y2:60+Math.sin(a)*r,stroke:f<=fraction&&fraction>0?gaugeColor(host.min+f*(host.max-host.min),levels,color):track,"stroke-width":width,"stroke-linecap":"round"},graphic);}
        label(graphic,100,60,value,18);
        if(showBounds){label(graphic,62,110,String(host.min),9);label(graphic,138,110,String(host.max),9);}
      }else{
        const vertical=kind==="vertical-slider", w=thickness??14;
        const x=vertical?56:15, y=vertical?10:76, width=vertical?w:170,height=vertical?98:w;
        svg("rect",{x,y,width,height,rx:w/2,fill:track},graphic);
        if(fraction>0)svg("rect",{x,y:vertical?y+height*(1-fraction):y,width:vertical?width:width*fraction,height:vertical?height*fraction:height,rx:Math.min(w/2,(vertical?height:width)*fraction/2),fill:active},graphic);
        label(graphic,vertical?132:100,vertical?59:43,value,18);
        if(showBounds){if(vertical){label(graphic,44,12,String(host.max),9,"end");label(graphic,44,106,String(host.min),9,"end");}
          else {label(graphic,15,110,String(host.min),9,"start");label(graphic,185,110,String(host.max),9,"end");}}
      }
      if(graphic.parentNode!==root)root.append(graphic);
    }
    if(style.parentNode!==root)root.append(style);
  }
  #restore(binding:Binding):void {
    if(binding.host.updated===binding.patched){
      if(binding.descriptor)Object.defineProperty(binding.host,"updated",binding.descriptor);
      else Reflect.deleteProperty(binding.host,"updated");
    }
    binding.style.remove();binding.graphic.remove();this.#bindings.delete(binding.host);
  }
  clear():void {for(const binding of this.#bindings.values())this.#restore(binding);}
}
