import type { GaugeModel } from "../model";
const ns="http://www.w3.org/2000/svg";
export function el<K extends keyof SVGElementTagNameMap>(parent:SVGElement,tag:K,attrs:Record<string,string|number>={}):SVGElementTagNameMap[K]{
 const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));parent.append(n);return n;
}
export function text(parent:SVGElement,x:number,y:number,value:string,size=12,anchor="middle",weight=400,fill="var(--primary-text-color)"){
 const n=el(parent,"text",{x,y,"text-anchor":anchor,"dominant-baseline":"middle","font-size":size,"font-weight":weight,fill});n.textContent=value;return n;
}
// One maximum value size across every variant. Fit long values and units
// inside their local safe area, never stretch the text or change the canvas.
export const gaugeValueSize=30;
export function value(parent:SVGElement,m:GaugeModel,x=100,y=57,maxWidth=148){
 const parts=m.unit&&m.text.endsWith(m.unit)?m.text.slice(0,-m.unit.length).trim():m.text;
 const hasUnit=!!m.unit&&(parts!==m.text||/^[-+\d\s.,]+$/.test(m.text));
 const estimate=Math.max(1,parts.length*.62+(hasUnit?(m.unit.length+1)*.32:0));
 const size=Math.min(gaugeValueSize,maxWidth/estimate);
 const n=text(parent,x,y,parts,size,"middle",600);
 n.setAttribute("data-mha-value","");n.setAttribute("data-mha-text-width",String(maxWidth));
 if(hasUnit){const u=el(n,"tspan",{"font-size":"0.5em","font-weight":400});u.textContent=" "+m.unit;}
}
export function fitGaugeText(root:SVGSVGElement){
 for(const n of root.querySelectorAll<SVGTextElement>("text[data-mha-text-width]")){
  const max=Number(n.getAttribute("data-mha-text-width"));
  const width=n.getComputedTextLength();
  if(width>max&&max>0){const size=Number(n.getAttribute("font-size"));n.setAttribute("font-size",String(size*max/width));}
 }
}
export function bounds(parent:SVGElement,m:GaugeModel,x1=17,x2=183,y=116){
 if(m.bounds){
  const low=text(parent,x1,y,String(m.min),10,"start",400,"var(--secondary-text-color)");
  const high=text(parent,x2,y,String(m.max),10,"end",400,"var(--secondary-text-color)");
  for(const n of [low,high])n.setAttribute("data-mha-text-width",String((x2-x1)/2-4));
 }
}
export function rect(parent:SVGElement,x:number,y:number,w:number,h:number,r:number,fill:string){
 return el(parent,"rect",{x,y,width:Math.max(0,w),height:Math.max(0,h),rx:Math.max(0,r),fill});
}
