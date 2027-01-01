import type {GaugeModel} from "../model";
import {generic} from "./generic";
import {temperature} from "./temperature";
import {battery} from "./battery";
import {fitGaugeText} from "./primitives";
import {gaugeViewBox} from "../layout";
export function renderGauge(root:SVGSVGElement,m:GaugeModel){
 root.replaceChildren();root.setAttribute("viewBox",gaugeViewBox);
 root.setAttribute("data-gauge-style",m.kind);
 root.setAttribute("data-gauge-family",m.family);
 if(m.kind==="thermometer")temperature(root,m);
 else if(m.kind==="battery")battery(root,m);
 else generic(root,m);
 fitGaugeText(root);
}
export function newGraphic():SVGSVGElement{return document.createElementNS("http://www.w3.org/2000/svg","svg");}
