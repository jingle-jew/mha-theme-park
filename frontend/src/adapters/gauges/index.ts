import type {Values} from "../../registry";
import type {Hass} from "../../ha";
import {classify,styleFor} from "./classification";
import {gaugeContext} from "./context";
import {gaugeFraction,model,type Level} from "./model";
import {newGraphic,renderGauge,renderImmersion,waveCss} from "./renderers";
import {bounds,fitGaugeText} from "./renderers/primitives";
import {fitGaugeBox,gaugeLayoutCss,nativeGaugeLayoutCss,gaugeViewBox} from "./layout";
interface GaugeHost extends HTMLElement{min:number;max:number;value:unknown;valueText?:string;label?:string;levels?:Level[];updated?:(...args:unknown[])=>void}
interface Binding{host:GaugeHost;style:HTMLStyleElement;fitStyle:HTMLStyleElement;resize?:ResizeObserver;graphic:SVGSVGElement;values:Values;hass?:Hass;signature:string;original:NonNullable<GaugeHost["updated"]>;patched:NonNullable<GaugeHost["updated"]>;descriptor?:PropertyDescriptor;card?:HTMLElement;layer?:SVGSVGElement;cardStyle?:HTMLStyleElement;observer?:IntersectionObserver;visible:boolean;paintKey?:string}
export const gaugeRequested=(values:Values)=>Object.keys(values).some(k=>k.startsWith("gauges."));
const owned=<T extends Element>(e:T)=>{e.setAttribute("data-mha-owned","");return e;};
export class NativeGauges{
 #bindings=new Map<HTMLElement,Binding>();
 #visibility=()=>{for(const b of this.#bindings.values())this.#motion(b);};
 apply(elements:ReadonlySet<HTMLElement>,values:Values,hass?:Hass):{count:number;fallback:number}{
 const active=gaugeRequested(values);for(const [element,b] of this.#bindings)if(!active||!elements.has(element)||!element.isConnected)this.#restore(b);
 let count=0,fallback=0;if(!active)return {count,fallback};
 const filtered=Object.fromEntries(Object.entries(values).filter(([k])=>k.startsWith("gauges."))),signature=JSON.stringify(filtered);
 for(const element of elements){
 const host=element as GaugeHost;
 if(!host.shadowRoot?.querySelector("svg.gauge")||typeof host.updated!=="function"){fallback++;continue;}
 let b=this.#bindings.get(host);
 if(!b){const original=host.updated,graphic=owned(newGraphic()),style=owned(document.createElement("style"));graphic.setAttribute("class","mha-gauge");
 const next:Binding={host,style,fitStyle:owned(document.createElement("style")),graphic,values:filtered,hass,signature,original,descriptor:Object.getOwnPropertyDescriptor(host,"updated"),visible:false,patched:(...args)=>{original.apply(host,args);this.#safePaint(next);}};
 try{host.updated=next.patched;if(!this.#bindings.size)document.addEventListener("visibilitychange",this.#visibility);this.#bindings.set(host,next);b=next;
 if(typeof ResizeObserver!=="undefined"){next.resize=new ResizeObserver(()=>this.#fit(next));next.resize.observe(host);}
 if(typeof IntersectionObserver!=="undefined"){next.observer=new IntersectionObserver(entries=>{next.visible=!!entries[0]?.isIntersecting;this.#motion(next);});next.observer.observe(host);}
 }catch{this.#restore(next);fallback++;continue;}
 }
 b.values=filtered;b.signature=signature;b.hass=hass;this.#safePaint(b);count++;
 }
 return {count,fallback};
 }
 #motion(b:Binding){const enabled=b.visible&&b.values["gauges.animateLiquid"]!==false&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches;for(const node of [b.graphic,b.layer])node?.toggleAttribute("data-mha-wave-active",enabled);}
 #fit(b:Binding){
  if(this.#bindings.get(b.host)!==b)return;
  const {width,height}=fitGaugeBox(b.host.clientWidth,b.host.clientHeight);
  if(width<=0||height<=0)return;
  const css=":host{--mha-gauge-fit-width:"+width+"px;--mha-gauge-fit-height:"+height+"px}";
  if(b.fitStyle.textContent!==css)b.fitStyle.textContent=css;
  if(b.fitStyle.parentNode!==b.host.shadowRoot)b.host.shadowRoot?.append(b.fitStyle);
  fitGaugeText(b.graphic);
 }
 #safePaint(b:Binding){try{this.#paint(b);}catch{this.#restore(b);}}
 #clearCard(b:Binding){b.layer?.remove();b.cardStyle?.remove();b.layer=undefined;b.cardStyle=undefined;b.card=undefined;}
 #paint(b:Binding){
 const {host,values,graphic,style}=b,root=host.shadowRoot;if(!root)return;
 const f=gaugeFraction(host.value,host.min,host.max),ctx=gaugeContext(host,b.hass),family=classify(ctx,values),kind=styleFor(family,values);
 const thickness=typeof values["gauges.thickness"]==="number"?values["gauges.thickness"]:undefined;
 const explicit=typeof values["gauges.color"]==="string",thresholds=values["gauges.thresholdColors"]!==false;
 const fallback=thresholds&&ctx.hasThresholds?"var(--gauge-color,var(--primary-color))":"var(--primary-color)";
 const unit=host.label||(typeof ctx.attributes?.unit_of_measurement==="string"&&!ctx.attribute?ctx.attributes.unit_of_measurement:"");
 const formatted=(host.valueText??String(host.value)).replace(/&nbsp;/g,"\u00a0");
 const m=model(kind,family,Number(host.value),host.min,host.max,formatted,unit,values,thresholds?host.levels??[]:[],fallback);
 const native=kind==="native"||f===undefined;
 const immersion=!native&&kind==="immersion"&&!!ctx.card;
 const key=JSON.stringify([m,native,immersion,ctx.entity,ctx.attribute]);
 if(key===b.paintKey&&style.parentNode===root&&(!immersion||b.layer?.parentNode===ctx.card)){this.#motion(b);return;}
 b.paintKey=key;
 if(!immersion||b.card!==ctx.card)this.#clearCard(b);
 if(native){
 style.textContent=gaugeLayoutCss+nativeGaugeLayoutCss+(thickness!==undefined?".levels-base,.level,.value{stroke-width:"+thickness+"px!important}":"")+
 (!thresholds||explicit?".value{stroke:"+String(values["gauges.color"]??"var(--primary-color)")+"!important}":"");
 // Reserve the same canvas for native min/max rather than adding a
 // second in-flow SVG below the gauge.
 if(m.bounds&&f!==undefined){
  graphic.replaceChildren();graphic.setAttribute("viewBox",gaugeViewBox);graphic.setAttribute("data-gauge-style","native");bounds(graphic,m);if(graphic.parentNode!==root)root.append(graphic);
  style.textContent+="svg.gauge{top:calc(50% - var(--mha-gauge-fit-height,100%) * .04)}svg.text{bottom:calc(50% - var(--mha-gauge-fit-height,100%) * .312)}";
 }else graphic.remove();
 }else{
 const css=gaugeLayoutCss+"svg.gauge,svg.text{display:none!important}"+waveCss;
 if(style.textContent!==css)style.textContent=css;
 if(graphic.parentNode!==root)root.append(graphic);
 renderGauge(graphic,m,immersion);graphic.setAttribute("role","img");graphic.setAttribute("aria-label",[formatted,host.min+" – "+host.max].join(", "));
 if(graphic.parentNode!==root)root.append(graphic);
 if(immersion&&ctx.card){
 const card=ctx.card;
 if(!b.layer){b.card=card;b.layer=owned(newGraphic());b.layer.setAttribute("class","mha-liquid-card");b.layer.setAttribute("aria-hidden","true");
 b.cardStyle=owned(document.createElement("style"));
 b.cardStyle.textContent="ha-card:has(>.mha-liquid-card){position:relative;isolation:isolate;overflow:hidden} .mha-liquid-card{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}"+waveCss;
 card.getRootNode().appendChild(b.cardStyle);card.prepend(b.layer);
 }
 renderImmersion(b.layer,m);
 }
 }
 if(style.parentNode!==root)root.append(style);this.#fit(b);this.#motion(b);
 }
 #restore(b:Binding){if(b.host.updated===b.patched){if(b.descriptor)Object.defineProperty(b.host,"updated",b.descriptor);else Reflect.deleteProperty(b.host,"updated");}b.observer?.disconnect();b.resize?.disconnect();this.#clearCard(b);b.fitStyle.remove();b.style.remove();b.graphic.remove();this.#bindings.delete(b.host);if(!this.#bindings.size)document.removeEventListener("visibilitychange",this.#visibility);}
 clear(){for(const b of this.#bindings.values())this.#restore(b);}
}
