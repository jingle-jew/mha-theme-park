import type {GaugeModel} from "../model";
import {generic} from "./generic";
import {temperature} from "./temperature";
import {liquid,waveCss,waves} from "./liquid";
import {battery} from "./battery";
import {humidity} from "./humidity";
import {rect,value,bounds,fitGaugeText} from "./primitives";
import {gaugeViewBox} from "../layout";
export {waveCss};
// Reuse the animated paths when only the level or color changes.
function preserveWave(root:SVGSVGElement,previous:SVGGElement|null){
 const next=root.querySelector<SVGGElement>(".mha-water-level");
 if(!previous||!next||previous.dataset.liquidShape!==next.dataset.liquidShape)return;
 previous.style.setProperty("--mha-level-y",next.style.getPropertyValue("--mha-level-y"));
 [...previous.children].forEach((path,i)=>{const source=next.children[i];if(source){for(const name of ["fill","opacity"])path.setAttribute(name,source.getAttribute(name)??"");}});
 next.replaceWith(previous);
}
export function renderGauge(root:SVGSVGElement,m:GaugeModel,immersionForeground=false){
 const previous=root.querySelector<SVGGElement>(".mha-water-level");
 root.replaceChildren();root.setAttribute("viewBox",gaugeViewBox);
 root.setAttribute("data-gauge-style",m.kind);
 root.setAttribute("data-gauge-family",m.family);
 if(immersionForeground){value(root,m,100,60);bounds(root,m);}
 else if(["thermometer","capsule","digital"].includes(m.kind))temperature(root,m);
 else if(["immersion","tank","droplet"].includes(m.kind))(m.family==="humidity"?humidity:liquid)(root,m);
 else if(m.kind==="battery")battery(root,m);
 else generic(root,m);
 preserveWave(root,previous);
 fitGaugeText(root);
}
export function renderImmersion(root:SVGSVGElement,m:GaugeModel){
 const existing=root.querySelector<SVGGElement>(".mha-water-level");
 if(existing){
  existing.style.setProperty("--mha-level-y",(125*(1-m.fraction)+(m.fraction===0?8:m.fraction===1?-8:0))+"px");
  for(const path of existing.querySelectorAll(".mha-wave"))path.setAttribute("fill",m.color);
  return;
 }
 const previous=root.querySelector<SVGGElement>(".mha-water-level");
 root.replaceChildren();root.setAttribute("viewBox",gaugeViewBox);root.setAttribute("preserveAspectRatio","none");
 waves(root,m,c=>rect(c,0,0,200,125,0,"white"),0,0,200,125,true);
 preserveWave(root,previous);
}
export function newGraphic():SVGSVGElement{return document.createElementNS("http://www.w3.org/2000/svg","svg");}
