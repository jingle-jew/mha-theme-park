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
export function capsule(parent:SVGElement,m:GaugeModel,vertical=false){
 const w=Math.max(16,m.thickness*1.4),length=vertical?99:164,x=vertical?32:18,y=vertical?9:75;
 rect(parent,x,y,vertical?w:length,vertical?length:w,w/2,m.track);
 const f=m.fraction*length;
 if(f>0){
 rect(parent,x,vertical?y+length-f:y,vertical?w:f,vertical?f:w,Math.min(w/2,f/2),m.color);
 if(f>9)rect(parent,vertical?x+w*.23:x+f-5,vertical?y+length-f+4:y+w*.23,vertical?w*.54:2.5,vertical?2.5:w*.54,1.5,"#ffffff88");
 }
 value(parent,m,vertical?129:100,vertical?55:38,vertical?106:148);
 bounds(parent,m);
}
