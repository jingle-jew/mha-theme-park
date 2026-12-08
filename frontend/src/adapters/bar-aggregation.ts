import type { Values } from "../registry";

type Series = Record<string, unknown>;
type Point = [number, number | null];
const minute = 60_000;
const intervals = [1, 5, 15, 30, 60, 120, 240, 360, 720, 1440, 2880, 10080, 43200, 129600, 525600];
export const barMode = (values: Values) => values["charts.style"] === "vertical-bars" || values["charts.style"] === "horizontal-bars";
export const aggregationRequested = (values: Values) => values["charts.barInterval"] !== "none" &&
  (barMode(values) || values["charts.barInterval"] !== undefined || values["charts.barMethod"] !== undefined);
export const barSpacing = (values: Values) => Math.max(0, Math.min(80, Number(values["charts.barSpacing"] ?? 30)));

export function intervalMinutes(span: number, pixels: number, requested: unknown): number {
  const manual = Number(requested);
  if (requested !== undefined && requested !== "auto" && Number.isFinite(manual) && manual > 0) return manual;
  const target = Math.max(6, Math.min(60, Math.floor(pixels / 20)));
  const needed = span / minute / target;
  return intervals.find(n => n >= needed) ?? Math.ceil(needed / 525600) * 525600;
}

function time(value: unknown): number | undefined {
  if (value instanceof Date) return Number.isFinite(+value) ? +value : undefined;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function aggregatePoints(points: Point[], step: number, method: unknown, start: number, end: number): Point[] {
  const buckets = new Map<number, {sum: number; count: number; min: number; max: number; last: number; time: number}>();
  for (const [t, value] of points) {
    if (t < start || t > end) continue;
    const key = Math.min(Math.floor((t-start)/step), Math.max(0,Math.ceil((end-start)/step)-1));
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {sum:0,count:0,min:Infinity,max:-Infinity,last:0,time:-Infinity};
      buckets.set(key,bucket);
    }
    if (value === null) continue;
    bucket.sum += value; bucket.count++;
    bucket.min = Math.min(bucket.min,value); bucket.max = Math.max(bucket.max,value);
    if (t >= bucket.time) { bucket.last=value; bucket.time=t; }
  }
  return [...buckets.entries()].sort(([a],[b])=>a-b).map(([key,b]) => {
    const t0=start+key*step, t1=Math.min(end,t0+step);
    const value = !b.count ? null : method==="minimum" ? b.min : method==="maximum" ? b.max :
      method==="last-value" ? b.last : method==="sum-values" ? b.sum : b.sum/b.count;
    return [(t0+t1)/2,value===null||!Number.isFinite(value)?null:value];
  });
}

export interface BarContext { axis?: Record<string,unknown>; pixels: number }
export interface BarPlan { data: Point[][]; width: number; minutes: number }

/** Never rewrite native statistics bars, categorical charts, custom dimensions
 * or missing/irregular multi-series groups. Source arrays remain untouched. */
export function barPlan(series: Series[], values: Values, context?: BarContext): BarPlan | undefined {
  if (values["charts.barInterval"] === "none" || !context || context.axis?.type !== "time" || !series.length ||
      series.some(s=>s.type!=="line" || s.stack || s.datasetIndex || s.encode || s.markLine || s.markArea || !Array.isArray(s.data))) return;
  const groups: Point[][] = [];
  let earliest=Infinity, latest=-Infinity;
  for (const s of series) {
    const points: Point[] = [];
    for (const p of s.data as unknown[]) {
      if (!Array.isArray(p) || p.length!==2 || time(p[0])===undefined ||
          (p[1]!==null && (typeof p[1]!=="number" || !Number.isFinite(p[1])))) return;
      const t=time(p[0])!;
      earliest=Math.min(earliest,t);latest=Math.max(latest,t);
      points.push([t,p[1] as number|null]);
    }
    if (!points.length) return;
    groups.push(points);
  }
  const start=time(context.axis.min)??earliest, end=time(context.axis.max)??latest;
  const span=end-start;
  if (!(span>=minute) || !Number.isFinite(span) || !Number.isFinite(context.pixels) || context.pixels<=0) return;
  const minutes=intervalMinutes(span,context.pixels,values["charts.barInterval"]);
  const step=minutes*minute;
  const method=values["charts.barMethod"]??"mean-values";
  const data=groups.map(points=>aggregatePoints(points,step,method,start,end));
  // The native history tooltip falls back to raw samples for missing series.
  // Only aggregate multi-series charts when every series shares valid buckets.
  if(data.some(points=>!points.length) || data.length>1 && data.some(points=>points.length!==data[0]!.length ||
    points.some(([t,v],i)=>v===null || t!==data[0]![i]![0]))) return;
  const count=Math.max(1,Math.ceil(span/step));
  const width=Math.max(.5,Math.min(24,context.pixels/count*(1-barSpacing(values)/100)/series.length));
  return {data,width,minutes};
}
