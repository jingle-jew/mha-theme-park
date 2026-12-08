import type { GaugeModel } from "../model";
const ns="http://www.w3.org/2000/svg";
export function el<K extends keyof SVGElementTagNameMap>(parent:SVGElement,tag:K,attrs:Record<string,string|number>={}):SVGElementTagNameMap[K]{
 const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));parent.append(n);return n;
}
export function text(parent:SVGElement,x:number,y:number,value:string,size=12,anchor="middle",weight=400,fill="var(--primary-text-color)"){
 const n=el(parent,"text",{x,y,"text-anchor":anchor,"dominant-baseline":"middle","font-size":size,"font-weight":weight,fill});n.textContent=value;return n;
}
export function value(parent:SVGElement,m:GaugeModel,x=100,y=57,size=27){
 // Preserve the exact formatted HA value (including locale and unit).
 const parts=m.unit&&m.text.endsWith(m.unit)?m.text.slice(0,-m.unit.length).trim():m.text;
 const n=text(parent,x,y,parts,Math.min(size,115/Math.max(1,parts.length+(m.unit.length*.45)) * 1.8),"middle",600);
 if(m.unit&&(parts!==m.text||/^[-+\d\s.,]+$/.test(m.text))){const u=el(n,"tspan",{"font-size":size*.48,"font-weight":400});u.textContent=" "+m.unit;}
}
export function bounds(parent:SVGElement,m:GaugeModel,x1=17,x2=183,y=116){
 if(m.bounds){text(parent,x1,y,String(m.min),10,"start",400,"var(--secondary-text-color)");text(parent,x2,y,String(m.max),10,"end",400,"var(--secondary-text-color)");}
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
 value(parent,m,vertical?124:100,vertical?55:38,vertical?24:31);
 bounds(parent,m,vertical?12:18,vertical?79:182,vertical?120:116);
}
