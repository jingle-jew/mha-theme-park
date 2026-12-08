import type {GaugeModel} from "../model";
import {rect,value,bounds} from "./primitives";
export function battery(parent:SVGElement,m:GaugeModel){
 value(parent,m,100,33,33);rect(parent,23,62,150,39,10,m.track);rect(parent,176,73,6,17,3,m.track);
 const f=142*m.fraction;if(f>0)rect(parent,27,66,f,31,Math.min(7,f/2),m.color);
 bounds(parent,m);
}
