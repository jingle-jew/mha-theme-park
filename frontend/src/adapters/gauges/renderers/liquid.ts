import type {GaugeModel} from "../model";
import {el,rect,value,bounds} from "./primitives";
let serial=0;
export const waveCss=`
 @keyframes mha-gauge-wave {from{transform:translateX(0)}to{transform:translateX(-80px)}}
 .mha-wave {animation:mha-gauge-wave 4s linear infinite;animation-play-state:paused}
 [data-mha-wave-active] .mha-wave {animation-play-state:running}
 .mha-wave.back {animation-duration:6s;animation-direction:reverse}
 .mha-water-level {transition:transform .55s ease;transform:translateY(var(--mha-level-y,0px))}
 .mha-wave {transition:opacity .25s ease}
 @media(prefers-reduced-motion:reduce){.mha-wave{animation:none!important}.mha-water-level{transition:none!important}}
`;
export function waves(parent:SVGElement,m:GaugeModel,shape:(clip:SVGClipPathElement)=>void,x:number,y:number,w:number,h:number,full=false){
 const id="mha-liquid-"+(++serial),defs=el(parent,"defs"),clip=el(defs,"clipPath",{id});shape(clip);
 const content=el(parent,"g",{"clip-path":"url(#"+id+")"});
 const level=el(content,"g",{class:"mha-water-level","data-liquid-shape":[x,y,w,h,full].join(":")});
 level.style.setProperty("--mha-level-y",(y+h*(1-m.fraction)+(m.fraction===0?8:m.fraction===1?-8:0))+"px");
 const span=Math.ceil((w+160)/80)*80;
 const wave=(offset:number,opacity:number,back:boolean)=>{
 let d="M"+(x-80)+" "+offset;
 for(let i=0;i<span/80;i++)d+=" q20 -6 40 0 t40 0";
 d+=" V"+(h+20)+" H"+(x-80)+" Z";
 el(level,"path",{d,fill:m.color,opacity,class:back?"mha-wave back":"mha-wave"});
 };
 wave(-3,full?.16:.45,true);wave(3,full?.28:.88,false);
}
export function liquid(parent:SVGElement,m:GaugeModel){
 if(m.kind==="immersion"){
 waves(parent,m,c=>rect(c,0,0,200,125,0,"white"),0,0,200,125,true);
 value(parent,m,100,59,34);bounds(parent,m);return;
 }
 if(m.kind==="tank"){
 rect(parent,21,13,66,96,13,m.track);rect(parent,42,7,24,8,3,"var(--secondary-text-color)");
 waves(parent,m,c=>rect(c,21,13,66,96,13,"white"),21,13,66,96);
 if(m.ticks)for(let i=0;i<5;i++)el(parent,"line",{x1:91,x2:i%2?96:100,y1:17+i*22,y2:17+i*22,stroke:"var(--secondary-text-color)"});
 value(parent,m,143,60,24);bounds(parent,m);return;
 }
 const d="M57 8 C45 30 21 52 21 76 A36 36 0 0 0 93 76 C93 52 69 30 57 8Z";
 el(parent,"path",{d,fill:m.track});
 waves(parent,m,c=>el(c,"path",{d}),21,8,72,104);
 value(parent,m,145,60,25);bounds(parent,m);
}
