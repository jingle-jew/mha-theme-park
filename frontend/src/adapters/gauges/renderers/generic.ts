import type {GaugeModel} from "../model";
import {gaugeColor} from "../model";
import {el,value,bounds,capsule} from "./primitives";
export function generic(parent:SVGElement,m:GaugeModel){
 if(m.kind==="vertical-slider"||m.kind==="horizontal-slider"||m.kind==="capsule"){capsule(parent,m,m.kind!=="horizontal-slider");return;}
 if(m.kind==="graduated"){
 // A dedicated taller viewport keeps the full 270° arc proportional.
 // The occupied width matches the native gauge rather than half the card.
 parent.setAttribute("viewBox","0 0 200 175");
 const cx=100,cy=94,r=87;
 for(let i=0;i<33;i++){const f=i/32,a=(135+270*f)*Math.PI/180,l=m.ticks&&i%8===0?24:17;
 el(parent,"line",{x1:cx+Math.cos(a)*(r-l),y1:cy+Math.sin(a)*(r-l),x2:cx+Math.cos(a)*r,y2:cy+Math.sin(a)*r,stroke:m.fraction>0&&f<=m.fraction?gaugeColor(m.min+f*(m.max-m.min),m.levels,m.color):m.track,"stroke-width":Math.max(3,Math.min(9,m.thickness*.4)),"stroke-linecap":"round"});
 }
 value(parent,m,cx,cy+1,40);bounds(parent,m,20,180,167);return;
 }
 if(m.kind==="ring"){
 el(parent,"circle",{cx:100,cy:60,r:44,fill:"none",stroke:m.track,"stroke-width":Math.min(22,m.thickness)});
 if(m.fraction>0)el(parent,"circle",{cx:100,cy:60,r:44,fill:"none",stroke:m.color,"stroke-width":Math.min(22,m.thickness),"stroke-linecap":"round",pathLength:100,"stroke-dasharray":m.fraction*100+" 100",transform:"rotate(-90 100 60)"});
 value(parent,m,100,60,25);bounds(parent,m);return;
 }
 const attrs={d:"M45 90 A55 55 0 0 1 155 90",fill:"none","stroke-width":Math.min(24,m.thickness)};
 el(parent,"path",{...attrs,stroke:m.track});if(m.fraction>0)el(parent,"path",{...attrs,stroke:m.color,pathLength:100,"stroke-dasharray":m.fraction*100+" 100"});
 value(parent,m,100,76,25);bounds(parent,m);
}
