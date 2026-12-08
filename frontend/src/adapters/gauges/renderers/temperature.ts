import type {GaugeModel} from "../model";
import {el,rect,value,bounds,capsule} from "./primitives";
export function temperature(parent:SVGElement,m:GaugeModel){
 if(m.kind==="capsule"){capsule(parent,m,true);return;}
 if(m.kind==="digital"){
 value(parent,m,100,38,34);
 for(let i=0;i<20;i++)rect(parent,17+i*8.4,73,5.5,22,2.75,i/20<m.fraction?m.color:m.track);
 bounds(parent,m);return;
 }
 rect(parent,40,10,23,78,11.5,m.track);
 el(parent,"circle",{cx:51.5,cy:91,r:17,fill:m.track});
 const h=72*m.fraction;rect(parent,46,88-h,11,h+4,5.5,m.color);el(parent,"circle",{cx:51.5,cy:91,r:11,fill:m.color});
 if(m.ticks)for(let i=0;i<6;i++)el(parent,"line",{x1:68,x2:i%2?74:79,y1:12+i*14,y2:12+i*14,stroke:"var(--secondary-text-color)","stroke-width":1.2});
 value(parent,m,126,58,27);bounds(parent,m);
}
