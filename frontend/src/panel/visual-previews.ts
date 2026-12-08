import { t } from "../i18n";
import { html, svg, nothing } from "lit";
import type { Values } from "../registry";
import { aggregationRequested, barPlan } from "../adapters/bar-aggregation";

export const chartStyles = [["native","Natif"],["filled","Plein"],["vertical-bars","Barres verticales"],["horizontal-bars","Barres horizontales"]] as const;
export const gaugeStyles = [["native","Natif"],["graduated","Graduée"],["vertical-slider","Slider vertical"],["horizontal-slider","Slider horizontal"]] as const;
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
export function gaugePreview(kind: string, values: Values = {}, value = 74) {
  const fraction=value/100;
  const active=String(values["gauges.color"]??(values["gauges.thresholdColors"]===true&&value>=70?"var(--warning-color)":"var(--primary-color)"));
  const track="var(--divider-color)";
  const width=Number(values["gauges.thickness"]??12);
  const text=(x:number,y:number)=>svg`<text x=${x} y=${y} font-size="22" fill="var(--primary-text-color)" text-anchor="middle" dominant-baseline="middle">${value}%</text>`;
  return html`<svg viewBox="0 0 200 125" class="visual-sample" aria-hidden="true">
    ${kind==="native"?svg`<path d="M45 90 A55 55 0 0 1 155 90" stroke=${track} stroke-width=${width} fill="none"/>
      <path d="M45 90 A55 55 0 0 1 155 90" pathLength="100" stroke-dasharray=${value+" 100"} stroke=${active} stroke-width=${width} fill="none"/>${text(100,76)}`:kind==="graduated"?svg`
      ${Array.from({length:33},(_,i)=>{const a=(135+i*270/32)*Math.PI/180, r=47,l=values["gauges.ticks"]!==false&&i%8===0?15:10;return svg`<line x1=${100+Math.cos(a)*(r-l)} y1=${60+Math.sin(a)*(r-l)} x2=${100+Math.cos(a)*r} y2=${60+Math.sin(a)*r} stroke=${value>0&&i/32<=fraction?active:track} stroke-width=${Math.max(2,Math.min(7,width/3))} stroke-linecap="round"/>`;})}${text(100,60)}`:kind==="vertical-slider"?svg`
      <rect x="56" y="10" width=${width} height="98" rx=${width/2} fill=${track}/>
      <rect x="56" y=${108-98*fraction} width=${width} height=${98*fraction} rx=${Math.min(width/2,49*fraction)} fill=${active}/>${text(135,59)}`:svg`
      <rect x="15" y="76" width="170" height=${width} rx=${width/2} fill=${track}/>
      <rect x="15" y="76" width=${170*fraction} height=${width} rx=${Math.min(width/2,85*fraction)} fill=${active}/>${text(100,43)}`}
    ${values["gauges.minMax"]===true?svg`<g fill="var(--secondary-text-color)" font-size="10"><text x="15" y="120">0%</text><text x="185" y="120" text-anchor="end">100%</text></g>`:nothing}
  </svg>`;
}
