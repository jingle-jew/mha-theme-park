import { t } from "../i18n";
import { html, svg, nothing } from "lit";
import { ref } from "lit/directives/ref.js";
import { demoModel } from "../adapters/gauges/model";
import { renderGauge, waveCss } from "../adapters/gauges/renderers";
import type { Family,GaugeStyle } from "../adapters/gauges/classification";
import type { Values } from "../registry";
import { aggregationRequested, barPlan } from "../adapters/bar-aggregation";

export const chartStyles = [["native","Natif"],["filled","Plein"],["vertical-bars","Barres verticales"],["horizontal-bars","Barres horizontales"]] as const;

const points=[20,22,21,25,23,27,25,28];
export function chartPreview(kind: string, values: Values = {}, demo = false) {
  const color=String(values["charts.color"] ?? (kind==="native"?"var(--primary-color)":"var(--accent-color,var(--primary-color))"));
  const horizontal=kind==="horizontal-bars";
  const bars=horizontal||kind==="vertical-bars";
  const plotLength=horizontal?100:210;
  const plan=demo&&aggregationRequested({...values,"charts.style":kind})?barPlan([{type:"line",data:Array.from({length:288},(_,i)=>[i*300000,22+2*Math.sin(i/288*12)+i/288*5])}],values,{axis:{type:"time",min:0,max:86400000},pixels:plotLength}):undefined;
  const samples=plan?plan.data[0]!.map(p=>p[1]??0):points;
  const max=plan?Math.max(28,...samples):28;
  const min=plan?Math.min(16,...samples):16;
  const coords=samples.map((v,i)=>[34+(plan?(i+.5)/samples.length:i/(samples.length-1))*203,112-(v-min)/(max-min)*84] as const);
  const path=coords.map(([x,y],i)=>{
    if(!i)return `M${x} ${y}`;
    const [px,py]=coords[i-1]!;
    const mid=(px+x)/2;
    return values["charts.smooth"]===true?` C ${mid},${py} ${mid},${y} ${x},${y}`:`L${x} ${y}`;
  }).join(" ");
  const step=plotLength/samples.length;
  const bw=plan?Math.min(step,plan.width):horizontal?10:18;
  return html`<svg viewBox="0 0 260 150" class="visual-sample" aria-hidden="true">
    ${values["charts.grid"]!==false?[28,56,84,112].map(y=>svg`<line x1="30" y1=${y} x2="240" y2=${y} stroke="var(--divider-color)" stroke-dasharray="3 3"/>`):nothing}
    ${bars?samples.map((v,i)=>horizontal?svg`<rect x="30" y=${12+i*step+(step-bw)/2} width=${(v-min)/(max-min)*195} height=${bw} rx=${Math.min(3,bw/3)} fill=${color}/>`:svg`<rect x=${30+i*step+(step-bw)/2} y=${112-(v-min)/(max-min)*84} width=${bw} height=${(v-min)/(max-min)*84} rx=${Math.min(3,bw/3)} fill=${color}/>`):svg`
      ${kind==="filled"||typeof values["charts.fill"]==="number"?svg`<path d=${path+` L${coords.at(-1)![0]} 112 L${coords[0]![0]} 112 Z`} fill=${color} opacity=${Number(values["charts.fill"]??24)/100}/>`:nothing}
      <path d=${path} fill="none" stroke=${color} stroke-width=${Number(values["charts.lineWidth"]??1.5)} stroke-linejoin="round" stroke-linecap="round"/>
      ${values["charts.points"]===true?coords.map(([x,y])=>svg`<circle cx=${x} cy=${y} r="3" fill=${color}/>`):nothing}`}
    ${values["charts.axisX"]!==false?svg`<path d="M30 112H240" stroke="var(--divider-color)"/><g fill="var(--secondary-text-color)" font-size="9"><text x="30" y="130">${horizontal?"16":"00:00"}</text><text x="132" y="130">${horizontal?"22":"12:00"}</text><text x="217" y="130">${horizontal?"28":"18:00"}</text></g>`:nothing}
    ${values["charts.axisY"]!==false?svg`<path d="M30 25V112" stroke="var(--divider-color)"/><g fill="var(--secondary-text-color)" font-size="9"><text x="5" y="29">${horizontal?"00h":"28°"}</text><text x="5" y="112">${horizontal?"18h":"16°"}</text></g>`:nothing}
  </svg>${plan?html`<small>${t("ui.aggregate_demo",{count:plan.data[0]!.length,kind:bars?t("ui.bars"):t("ui.points"),minutes:plan.minutes})}</small>`:nothing}`;
}
// Both real cards and the editor use exactly the same SVG renderer.
export function gaugePreview(kind: string, values: Values = {}, value = 74, family:Family="generic",animate=false) {
 const m=demoModel(kind as GaugeStyle,family,value,values,animate);
 let observer:IntersectionObserver|undefined;
 return html`<svg class="visual-sample gauge-sample" aria-hidden="true" ${ref(element=>{
  if(!(element instanceof SVGSVGElement)){observer?.disconnect();return;}
  const signature=JSON.stringify(m);
  if(element.dataset.mhaPreview!==signature){
   element.dataset.mhaPreview=signature;renderGauge(element,m);
   const style=document.createElementNS("http://www.w3.org/2000/svg","style");style.textContent=waveCss;element.prepend(style);
  }
  if(m.animated&&typeof IntersectionObserver!=="undefined"){
   observer=new IntersectionObserver(entries=>element.toggleAttribute("data-mha-wave-active",!!entries[0]?.isIntersecting));observer.observe(element);
  }else element.removeAttribute("data-mha-wave-active");
 })}></svg>`;
}
