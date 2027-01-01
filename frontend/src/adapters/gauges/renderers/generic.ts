import type {GaugeModel} from "../model";
import {dial,linear} from "./instruments";
import {el,value,bounds} from "./primitives";
export function generic(parent:SVGElement,m:GaugeModel){
 if(m.kind==="graduated")return dial(parent,m);
 if(m.kind==="linear")return linear(parent,m);
 const attrs={d:"M20 104 A80 80 0 0 1 180 104",fill:"none","stroke-width":Math.min(24,m.thickness)};
 el(parent,"path",{...attrs,stroke:m.track});if(m.fraction>0)el(parent,"path",{...attrs,stroke:m.color,pathLength:100,"stroke-dasharray":m.fraction*100+" 100"});
 value(parent,m,100,82);bounds(parent,m);
}
