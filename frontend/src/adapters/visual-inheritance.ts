import { nativeChartInputs, auxiliaryStatisticBoundary } from "./charts";
import { gaugesAvailable } from "../modules/availability";
import type { Values } from "../registry";

type Options = Record<string, unknown>;
export type Observation = Record<string, string>;
export const mixedValue = "Variable";
const record = (v: unknown): Options => v && typeof v === "object" && !Array.isArray(v) ? v as Options : {};
const records = (v: unknown): Options[] => Array.isArray(v) ? v.map(record) : v && typeof v === "object" ? [record(v)] : [];
const bool = (v: unknown): string | undefined => typeof v === "boolean" ? v ? "Oui" : "Non" : undefined;
const number = (v: unknown): string | undefined => typeof v === "number" && Number.isFinite(v) ? String(v) : undefined;

/** A missing observation is not a negative observation. */
export function consensus(values: (string | undefined)[]): string | undefined {
  const known = [...new Set(values.filter((v): v is string => v !== undefined && v !== ""))];
  if (known.length > 1) return mixedValue;
  return known.length === 1 && values.every(v => v === known[0]) ? known[0] : undefined;
}
function add(result: Observation, key: string, value: string | undefined) {
  if (value !== undefined) result[key] = value;
}
export function chartObservation(options: unknown): Observation {
  const o = record(options), result: Observation = {};
  const all = records(o.series);
  if(!all.length||all.some(s=>s.type!=="line"&&s.type!=="bar"))return result;
  const series = all.filter(s => s.type === "line");
  const x = records(o.xAxis), y = records(o.yAxis);
  const axis = (a: Options) => bool(a.show === false ? false : record(a.axisLabel).show);
  add(result,"charts.axisX",consensus(x.map(axis)));
  add(result,"charts.axisY",consensus(y.map(axis)));
  add(result,"charts.grid",consensus([...x,...y].map(a=>bool(a.show === false ? false : record(a.splitLine).show))));
  add(result,"charts.tooltip",consensus(records(o.tooltip).map(t=>bool(t.show))));
  add(result,"charts.smooth",consensus(series.map(s=>s.step ? "Non" : bool(typeof s.smooth==="number"?s.smooth>0:s.smooth))));
  add(result,"charts.points",consensus(series.filter(s=>!auxiliaryStatisticBoundary(s,all)).map(s=>bool(s.symbol==="none"||s.symbolSize===0||s.showSymbol===false?false:s.showSymbol))));
  add(result,"charts.lineWidth",consensus(series.map(s=>number(record(s.lineStyle).width))));
  add(result,"charts.fill",consensus(series.map(s=>s.areaStyle==null?"0":number(typeof record(s.areaStyle).opacity==="number"?Number(record(s.areaStyle).opacity)*100:undefined))));
  const palette=Array.isArray(o.color)?o.color:[o.color];
  add(result,"charts.color",consensus(all.map((s,i)=>{
    const color=(s.type==="line"?record(s.lineStyle).color:undefined)??record(s.itemStyle).color??s.color??palette[i%palette.length];
    return typeof color==="string"&&color.trim()?color.trim():undefined;
  })));
  return result;
}
/** Apply the documented HA ECharts theme defaults to unmodified options.
 * Defaults are used only where the native input is absent, never to replace
 * a component-specific setting. */
export function nativeChartObservation(options:unknown,series:unknown,colors:unknown[]):Observation{
  const o=record(options);
  const axis=(a:Options)=>({...a,show:a.show??true,axisLabel:{show:true,...record(a.axisLabel)},
    splitLine:{show:a.type==="category"?false:true,...record(a.splitLine)}});
  const prepared=records(series).map(s=>s.type==="line"?{...s,smooth:s.smooth??false,showSymbol:s.showSymbol??true,
    lineStyle:{width:1.5,...record(s.lineStyle)},...(s.areaStyle?{areaStyle:{opacity:.7,...record(s.areaStyle)}}:{})}:s);
  return chartObservation({...o,series:prepared,color:o.color??colors,xAxis:records(o.xAxis).map(axis),yAxis:records(o.yAxis).map(axis),
    tooltip:records(o.tooltip).map(t=>({show:true,...t}))});
}

export function gaugeObservation(element: HTMLElement): Observation {
  const result: Observation = {};
  const host = element as HTMLElement & {levels?: unknown[]; needle?: boolean};
  add(result,"gauges.thresholdColors",Array.isArray(host.levels)?bool(host.levels.length>0):undefined);
  const stroke=host.shadowRoot?.querySelector(".levels-base,.value");
  if(stroke){
    const style=getComputedStyle(stroke);
    const width=parseFloat(style.strokeWidth);
    add(result,"gauges.thickness",number(width));
    const value=host.shadowRoot?.querySelector(".value");
    if(value&&!host.levels?.length)add(result,"gauges.color",getComputedStyle(value).stroke);
  }
  return result;
}

export function mergeObservations(items: Observation[]): Observation {
  const result: Observation = {};
  for(const key of new Set(items.flatMap(item=>Object.keys(item))))add(result,key,consensus(items.map(item=>item[key])));
  return result;
}

/** Sample only mounted, visible native hosts, not the synthetic MHA preview. */
export function observeVisuals(root: HTMLElement, overrides: Values): Observation {
  const charts: Observation[] = [], lineCharts: Observation[] = [], gauges: Observation[] = [];
  const walk=(node: Element|ShadowRoot)=>{
    if(node instanceof HTMLElement && node.localName==="mha-theme-park-editor")return;
    if(node instanceof HTMLElement && node.localName==="ha-chart-base"){
      if(!node.getClientRects().length)return;
      const host=node as HTMLElement & {chart?:{getOption():unknown};data?:unknown;options?:unknown};
      try{
        if(host.chart){
          const raw=nativeChartInputs.get(host);
          const current=host.chart.getOption();
          const original=raw?.series??(raw?host.data:record(current).series);
          const series=records(original);
          if(series.length&&series.every(s=>s.type==="line"||s.type==="bar")){
            const style=getComputedStyle(host);
            const colors=series.map((_,i)=>style.getPropertyValue(`--graph-color-${i+1}`).trim()||style.getPropertyValue(`--color-${i+1}`).trim());
            const observed=raw?nativeChartObservation(raw.options??host.options,original,colors):chartObservation(current);
            charts.push(observed);
            if(series.some(s=>s.type==="line"))lineCharts.push(observed);
          }
        }
      }catch{/* incompatible host */}
      return;
    }
    if(node instanceof HTMLElement && node.localName==="ha-gauge"){
      if(!node.getClientRects().length)return;
      if(gaugesAvailable&&(overrides["gauges.style"]===undefined||overrides["gauges.style"]==="native"))gauges.push(gaugeObservation(node));
      return;
    }
    if(node instanceof Element && node.shadowRoot)walk(node.shadowRoot);
    for(const child of node.children)walk(child);
  };
  walk(root);
  const result={...mergeObservations(charts),...mergeObservations(gauges)};
  const lineValues=mergeObservations(lineCharts);
  for(const key of ["charts.smooth","charts.points","charts.lineWidth","charts.fill"]){
    delete result[key];
    if(lineValues[key]!==undefined)result[key]=lineValues[key]!;
  }
  for(const key of Object.keys(result))if(key.startsWith("gauges.")&&Object.hasOwn(overrides,key))delete result[key];
  return result;
}
