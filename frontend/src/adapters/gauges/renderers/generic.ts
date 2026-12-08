import type {GaugeModel} from "../model";
import {gaugeColor} from "../model";
import {el,value,bounds,capsule} from "./primitives";
export function generic(parent:SVGElement,m:GaugeModel){
 if(m.kind==="vertical-slider"||m.kind==="horizontal-slider"||m.kind==="capsule"){capsule(parent,m,m.kind!=="horizontal-slider");return;}
 if(m.kind==="graduated"){
 // Fit the whole 270° silhouette in the common canvas, including stroke.
 const cx=100,cy=65,r=57;
 for(let i=0;i<33;i++){const f=i/32,a=(135+270*f)*Math.PI/180,l=m.ticks&&i%8===0?16:11;
 el(parent,"line",{x1:cx+Math.cos(a)*(r-l),y1:cy+Math.sin(a)*(r-l),x2:cx+Math.cos(a)*r,y2:cy+Math.sin(a)*r,stroke:m.fraction>0&&f<=m.fraction?gaugeColor(m.min+f*(m.max-m.min),m.levels,m.color):m.track,"stroke-width":Math.max(2,Math.min(6,m.thickness/3)),"stroke-linecap":"round"});
 }
 value(parent,m,cx,cy,82);bounds(parent,m);return;
 }
 if(m.kind==="ring"){
 el(parent,"circle",{cx:100,cy:60,r:46,fill:"none",stroke:m.track,"stroke-width":Math.min(22,m.thickness)});
 if(m.fraction>0)el(parent,"circle",{cx:100,cy:60,r:46,fill:"none",stroke:m.color,"stroke-width":Math.min(22,m.thickness),"stroke-linecap":"round",pathLength:100,"stroke-dasharray":m.fraction*100+" 100",transform:"rotate(-90 100 60)"});
 value(parent,m,100,60,68);bounds(parent,m);return;
 }
 const attrs={d:"M20 104 A80 80 0 0 1 180 104",fill:"none","stroke-width":Math.min(24,m.thickness)};
 el(parent,"path",{...attrs,stroke:m.track});if(m.fraction>0)el(parent,"path",{...attrs,stroke:m.color,pathLength:100,"stroke-dasharray":m.fraction*100+" 100"});
 value(parent,m,100,82);bounds(parent,m);
}
