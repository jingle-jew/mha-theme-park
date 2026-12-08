import type { Values } from "../../registry";
import type { Family,GaugeStyle } from "./classification";
export interface Level {level:number;stroke:string}
export function gaugeFraction(value:unknown,min:number,max:number):number|undefined{
 if((typeof value!=="number"&&typeof value!=="string")||String(value).trim()===""||!Number.isFinite(min)||!Number.isFinite(max)||min>=max)return;
 const n=Number(value);if(!Number.isFinite(n))return;
 return Math.max(0,Math.min(1,(n-min)/(max-min)));
}
export function gaugeColor(value:number,levels:readonly Level[],fallback:string):string{
 let color=fallback;for(const level of [...levels].sort((a,b)=>a.level-b.level))if(value>=level.level&&typeof level.stroke==="string")color=level.stroke;
 return color;
}
export interface GaugeModel {kind:GaugeStyle;family:Family;fraction:number;value:number;min:number;max:number;text:string;unit:string;color:string;track:string;thickness:number;ticks:boolean;bounds:boolean;animated:boolean;levels:readonly Level[]}
export function model(kind:GaugeStyle,family:Family,value:number,min:number,max:number,text:string,unit:string,values:Values,levels:readonly Level[]=[],fallback="var(--primary-color)",motion=true):GaugeModel{
 const color=String(values["gauges.color"]??fallback);
 const activeLevels=values["gauges.thresholdColors"]===false?[]:levels;
 return {kind,family,value,min,max,text,unit,fraction:gaugeFraction(value,min,max)??0,color:gaugeColor(value,activeLevels,color),track:"color-mix(in srgb,var(--primary-color) 17%,var(--card-background-color))",thickness:typeof values["gauges.thickness"]==="number"?values["gauges.thickness"]:20,ticks:values["gauges.ticks"]!==false,bounds:values["gauges.minMax"]===true,animated:motion&&values["gauges.animateLiquid"]!==false,levels:activeLevels};
}
export function demoModel(kind:GaugeStyle,family:Family,percent:number,values:Values,motion=false):GaugeModel{
 const temp=family==="temperature",value=temp?Math.round(percent*.4*10)/10:percent;
 return model(kind,family,value,0,temp?40:100,new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(value),temp?"°C":"%",values,[],"var(--primary-color)",motion);
}
