import type { GaugeModel } from "../model";
import { rect, value, bounds } from "./primitives";
import { finish } from "./instruments";

export function battery(parent:SVGElement,m:GaugeModel){
  const h=19+m.thickness, y=80-h/2;
  const rim="color-mix(in srgb,var(--primary-text-color) 45%,transparent)";
  const shell=rect(parent,21,y-5,150,h+10,11,"none");
  shell.setAttribute("stroke",rim);
  shell.setAttribute("stroke-width","2");
  rect(parent,175,71,5,18,2.5,rim);
  const fill=finish(parent,m.color,true);
  for(let i=0;i<10;i++){
    const x=26+i*14.25;
    const fraction=Math.min(1,Math.max(0,m.fraction*10-i));
    rect(parent,x,y,11.75,h,3,m.track);
    if(fraction>0){
      const w=11.75*fraction;
      rect(parent,x,y,w,h,Math.min(3,w/2),fill);
      if(w>4)rect(parent,x+1.5,y+1.5,w-3,1.4,.7,"#ffffff55");
    }
  }
  value(parent,m,100,29);
  bounds(parent,m,21,171,117);
}
