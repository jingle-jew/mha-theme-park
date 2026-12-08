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
  add(result,"charts.points",consensus(series.map(s=>bool(s.showSymbol))));
  add(result,"charts.lineWidth",consensus(series.map(s=>number(record(s.lineStyle).width))));
  add(result,"charts.fill",consensus(series.map(s=>s.areaStyle==null?"0":number(typeof record(s.areaStyle).opacity==="number"?Number(record(s.areaStyle).opacity)*100:undefined))));
  add(result,"charts.color",consensus(series.map(s=>typeof s.color==="string"?s.color:undefined)));
  return result;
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
      if(overrides["charts.style"]===undefined||overrides["charts.style"]==="native"||overrides["charts.style"]==="filled"){
        const host=node as HTMLElement & {chart?:{getOption():unknown}};
        try{
          if(host.chart){
            const options=host.chart.getOption(), series=records(record(options).series);
            if(series.length&&series.every(s=>s.type==="line"||s.type==="bar")){
              const observed=chartObservation(options);
              charts.push(observed);
              if(series.some(s=>s.type==="line"))lineCharts.push(observed);
            }
          }
        }catch{/* incompatible host */}
      }
      return;
    }
    if(node instanceof HTMLElement && node.localName==="ha-gauge"){
      if(!node.getClientRects().length)return;
      if(overrides["gauges.style"]===undefined||overrides["gauges.style"]==="native")gauges.push(gaugeObservation(node));
      return;
    }
    if(node instanceof Element && node.shadowRoot)walk(node.shadowRoot);
    for(const child of node.children)walk(child);
  };
  walk(root);
  const result={...mergeObservations(charts),...mergeObservations(gauges)};
  const lineValues=mergeObservations(lineCharts);
  for(const key of ["charts.smooth","charts.points","charts.lineWidth","charts.fill","charts.color"]){
    delete result[key];
    if(lineValues[key]!==undefined)result[key]=lineValues[key]!;
  }
  for(const key of Object.keys(result))if(Object.hasOwn(overrides,key))delete result[key];
  if(overrides["charts.style"]==="filled")delete result["charts.fill"];
  // The chart adapter may inject an accent even without an explicit chart color.
  if(overrides["palette.accent"]!==undefined||Object.keys(overrides).some(k=>k.startsWith("charts.")))delete result["charts.color"];
  return result;
}
