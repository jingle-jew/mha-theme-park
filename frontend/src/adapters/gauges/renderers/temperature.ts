import {finish,tick} from "./instruments";
import type {GaugeModel} from "../model";
import {el,rect,value} from "./primitives";
export function temperature(parent:SVGElement,m:GaugeModel){
 const cx=47, radius=3+m.thickness*.15, top=87-70*m.fraction;
 const rim="color-mix(in srgb,var(--primary-text-color) 42%,transparent)";
 el(parent,"path",{d:"M36 85 V17 A11 11 0 0 1 58 17 V85 A17 17 0 1 1 36 85Z",
   fill:m.track,stroke:rim,"stroke-width":1.5});
 const fill=finish(parent,m.color,true);
 rect(parent,cx-radius,top,2*radius,98-top,radius,fill);
 el(parent,"circle",{cx,cy:98,r:11.5,fill:m.color});
 el(parent,"path",{d:"M40 98 Q40 93 44 92",stroke:"#ffffff88","stroke-width":2.5,"stroke-linecap":"round",fill:"none"});
 if(m.ticks)for(let i=0;i<=20;i++){
   const y=17+i*3.5;
   tick(parent,66,y,i%5===0?79:71,y,i%5===0);
 }
 el(parent,"path",{d:`M64 ${top} l-5 -3 v6Z`,fill:m.color});
 value(parent,m,137,63,104);
 if(m.bounds){
   for(const [n,y] of [[m.max,17],[m.min,87]] as const){
     const label=el(parent,"text",{x:85,y,"dominant-baseline":"middle","font-size":10,
       fill:"var(--secondary-text-color)","data-mha-text-width":95});
     label.textContent=String(n);
   }
 }
}
