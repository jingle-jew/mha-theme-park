import type { GaugeModel } from "../model";
import { bounds, el, rect, value } from "./primitives";

const ink = "var(--primary-text-color)";
const muted = "var(--secondary-text-color)";
const surface = "var(--card-background-color)";
const mix = (color:string, amount:number, base:string) =>
  `color-mix(in srgb,${color} ${amount}%,${base})`;

// A distinct paint server per instance also keeps simultaneous gallery previews independent.
let serial = 0;
export function finish(parent:SVGElement, color:string, vertical=false) {
  const id = "mha-finish-" + ++serial;
  const gradient = el(el(parent,"defs"),"linearGradient",{
    id, x1:0, y1:vertical?1:0, x2:vertical?0:1, y2:0
  });
  el(gradient,"stop",{offset:0,"stop-color":mix(color,82,ink)});
  el(gradient,"stop",{offset:.58,"stop-color":color});
  el(gradient,"stop",{offset:1,"stop-color":mix(color,76,"white")});
  return `url(#${id})`;
}

export function tick(parent:SVGElement,x1:number,y1:number,x2:number,y2:number,major:boolean) {
  el(parent,"line",{x1,y1,x2,y2,stroke:muted,opacity:major ? .9 : .5,
    "stroke-width":major?1.55:1,"stroke-linecap":"round"});
}

function marker(parent:SVGElement,cx:number,cy:number,color:string) {
  el(parent,"circle",{cx,cy,r:5.6,fill:surface,stroke:color,"stroke-width":2.2});
  el(parent,"circle",{cx,cy,r:2.6,fill:color});
}

export function dial(parent:SVGElement,m:GaugeModel) {
  const angle = (fraction:number) => (135+270*fraction)*Math.PI/180;
  const x = (f:number,r:number) => 100+r*Math.cos(angle(f));
  const y = (f:number,r:number) => 66+r*Math.sin(angle(f));
  const radius = 59;
  const arc = (f:number,stroke:string) => el(parent,"path",{
    d:`M${x(0,radius)} ${y(0,radius)} A59 59 0 ${f>2/3?1:0} 1 ${x(f,radius)} ${y(f,radius)}`,
    stroke,fill:"none","stroke-width":3+m.thickness*.3,"stroke-linecap":"round"
  });
  arc(1,m.track);
  if(m.fraction>0)arc(m.fraction,finish(parent,m.color));
  if(m.ticks)for(let i=0;i<=32;i++){
    const f=i/32, major=i%4===0, inner=major?43:47;
    tick(parent,x(f,inner),y(f,inner),x(f,50),y(f,50),major);
  }
  marker(parent,x(m.fraction,radius),y(m.fraction,radius),m.color);
  value(parent,m,100,68,80);
  if(m.bounds){
    for(const [n,x,anchor] of [[m.min,46,"end"],[m.max,154,"start"]] as const){
      const label=el(parent,"text",{x,y:109,"text-anchor":anchor,"dominant-baseline":"middle",
        "font-size":10,fill:muted,"data-mha-text-width":42});
      label.textContent=String(n);
    }
  }
}

export function linear(parent:SVGElement,m:GaugeModel) {
  const h=4+m.thickness*.45, end=18+164*m.fraction;
  value(parent,m,100,34);
  rect(parent,18,70-h/2,164,h,h/2,m.track);
  if(end>18)rect(parent,18,70-h/2,end-18,h,h/2,finish(parent,m.color));
  marker(parent,end,70,m.color);
  if(m.ticks)for(let i=0;i<=40;i++){
    const x=18+164*i/40;
    tick(parent,x,85,x,i%10===0?99:i%5===0?95:90,i%5===0);
  }
  bounds(parent,m,17,183,111);
}
