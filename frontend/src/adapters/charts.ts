import type { Values } from "../registry";
import { aggregationRequested, barPlan, barSpacing, type BarContext } from "./bar-aggregation";
import { isMoreInfoStatistics, isSingleStatisticBand, moreInfoBand, MoreInfoAggregationLabel } from "./more-info-bars";

type Options = Record<string, unknown>;
type Series = Options;
export const nativeChartInputs=new WeakMap<HTMLElement,{options?:Options;series?:Series[]}>();
type ChartHost = HTMLElement & {
  data?: Series | Series[];
  options?: Options;
  _createOptions(): Options;
  _getSeries(): Series[];
  _setupChart(): Promise<void>;
  chart?: { isDisposed?: () => boolean };
  _loading?: boolean;
  selectMode?: string;
  zoomSlider?: "auto" | "always" | "never" | boolean;
  _hasZoomableXAxis?: () => boolean;
  _zoomRange?: [number, number];
  highlight?: unknown;
  updateComplete?: Promise<boolean>;
};
const asArray = (value: unknown): Options[] => Array.isArray(value) ? value : value && typeof value === "object" ? [value as Options] : [];
const record = (value: unknown): Options => value && typeof value === "object" && !Array.isArray(value) ? value as Options : {};
const has = (values: Values, key: string) => Object.hasOwn(values, "charts." + key);
const get = (values: Values, key: string) => values["charts." + key];
const chartPaletteKeys=new Set(["palette.primary","palette.accent","palette.text","palette.secondaryText","palette.border","palette.card","palette.info"]);
export const chartRequested = (values: Values) => Object.keys(values).some(key => key.startsWith("charts.")||chartPaletteKeys.has(key));
export function numericSeries(data: unknown): boolean {
  const series = asArray(data);
  return !!series.length && series.every(s => s.type === "line" || s.type === "bar");
}

/** Only plain two-dimensional time/value charts can be transposed without
 * reinterpreting data or custom rendering. Existing tooltip callbacks, zoom
 * controls, datasets and selection modes intentionally retain native axes. */
export function supportsHorizontal(options: Options, series: unknown, special = false, nativeHistoryTooltip = false): boolean {
  if (special || options.dataset || options.dataZoom || options.visualMap || !numericSeries(series)) return false;
  const x = asArray(options.xAxis), y = asArray(options.yAxis);
  if (x.length !== 1 || y.length !== 1 || !["time", "category"].includes(String(x[0]!.type)) || y[0]!.type !== "value") return false;
  const tooltip = record(options.tooltip);
  if (typeof tooltip.formatter === "function" && !nativeHistoryTooltip) return false;
  return asArray(series).every(s => !s.encode && !s.markArea && !s.markLine && !s.stack && !s.datasetIndex &&
    (!s.xAxisIndex || s.xAxisIndex === 0) && (!s.yAxisIndex || s.yAxisIndex === 0) &&
    (!s.data || Array.isArray(s.data) && s.data.every(d => Array.isArray(d) && d.length === 2)));
}

function axisOptions(input: unknown, values: Values, axis: "X" | "Y"): unknown {
  const apply = (a: Options) => {
    const output = { ...a };
    if (has(values, "axis" + axis)) {
      const visible = get(values, "axis" + axis) === true;
      // ECharts axis.show=false hides splitLine too. Keep axis geometry
      // present while independently controlling its visible decorations.
      output.show = true;
      output.axisLabel = { ...record(a.axisLabel), show: visible };
      output.axisLine = { ...record(a.axisLine), show: visible };
      output.axisTick = { ...record(a.axisTick), show: visible };
      if (!visible) output.name = "";
    }
    if (has(values, "grid")) output.splitLine = { ...record(a.splitLine), show: get(values, "grid") };
    return output;
  };
  return Array.isArray(input) ? asArray(input).map(apply) : input ? apply(record(input)) : input;
}

export function styleChartOptions(options: Options, values: Values, horizontal: boolean): Options {
  const result = { ...options };
  if (horizontal) {
    result.xAxis = { ...asArray(options.yAxis)[0], position: "bottom" };
    result.yAxis = { ...asArray(options.xAxis)[0], position: "left", inverse: true };
    // HA's internal zoom/brush assumes a horizontal time axis. Disable its
    // generated dataZoom for the transposed case, but keep native tooltips.
    result.dataZoom = [];
    result.toolbox = { show: false };
    // Native history tooltip expects axisValue to remain the timestamp,
    // and each value tuple to retain its original [timestamp, value] order.
    result.tooltip = { ...record(options.tooltip), axisPointer: { ...record(record(options.tooltip).axisPointer), axis: "y" } };
  }
  if (result.xAxis) result.xAxis = axisOptions(result.xAxis, values, "X");
  if (result.yAxis) result.yAxis = axisOptions(result.yAxis, values, "Y");
  if (has(values, "tooltip")) {
    const apply = (t: Options) => ({ ...t, show: get(values, "tooltip") });
    result.tooltip = Array.isArray(result.tooltip) ? asArray(result.tooltip).map(apply) : apply(record(result.tooltip));
  }
  return result;
}

// Native history/statistics series can specify a separate color for the
// stroke, fill and border. Retain the alpha of statistic bands (including
// fully transparent boundary lines) while replacing their base hue.
function withNativeAlpha(color:string,previous:unknown):string{
  if(typeof previous!=="string"||!/^#[0-9a-f]{8}$/i.test(previous)||!/^#[0-9a-f]{6}$/i.test(color))return color;
  return color+previous.slice(-2);
}
function paintSeries(source:Series,output:Series,color:string,band:boolean,filled:boolean){
  const line=record(output.lineStyle),item=record(output.itemStyle),area=record(output.areaStyle);
  const hue=(previous:unknown)=>band?withNativeAlpha(color,previous):color;
  const base=hue(source.color);
  output.color=base;
  output.itemStyle={...item,color:hue(item.color??source.color),...(item.borderColor!==undefined?{borderColor:hue(item.borderColor)}:{})};
  if(output.type==="line"){
    output.lineStyle={...line,color:hue(line.color??source.color)};
    if(output.areaStyle!=null)output.areaStyle={...area,color:filled&&!band?color:withNativeAlpha(color,area.color)};
  }
  // HA's explicit emphasis styles must not reintroduce a previous hue.
  for(const state of ["emphasis","select","blur"]){
    const previous=record(output[state]);
    if(!Object.keys(previous).length)continue;
    const next={...previous};
    for(const key of ["lineStyle","itemStyle","areaStyle"]){
      const style=record(previous[key]);
      if(style.color!==undefined||style.borderColor!==undefined)
        next[key]={...style,...(style.color!==undefined?{color:hue(style.color)}:{}),...(style.borderColor!==undefined?{borderColor:hue(style.borderColor)}:{})};
    }
    output[state]=next;
  }
}
/** HA's hidden min/max band boundaries are auxiliary geometry, not
 * independent data markers. Match their statistic ID, not arbitrary stacks. */
export function auxiliaryStatisticBoundary(source:Series,series:Series[]):boolean {
  if(typeof source.id!=="string"||!/-((min)|(max))$/.test(source.id))return false;
  const base=source.id.replace(/-(min|max)$/,"");
  return source.stack==="band-"+base&&series.some(s=>s.type==="line"&&s.id===base+"-mean"&&!s.stack);
}
export function styleChartSeries(series: Series[], values: Values, horizontal: boolean, context?: BarContext, singleStatisticBand=false): Series[] {
  const style = get(values, "style");
  const plan = aggregationRequested(values) ? barPlan(series, values, context) : undefined;
  return series.map((source,index) => {
    if (source.type !== "line" && source.type !== "bar") return source;
    const s = { ...source };
    if (style === "filled" && s.type === "line") {
      s.areaStyle = { ...record(s.areaStyle), opacity: typeof get(values, "fill") === "number" ? Number(get(values, "fill")) / 100 : .24 };
    } else if (style === "vertical-bars" || horizontal) {
      s.type = "bar";
      s.barMaxWidth = 24;
      if (plan) {
        s.data = plan.data[index];
        s.barWidth = plan.width;
        s.barGap = "0%";
      } else if (has(values,"barSpacing")) {
        s.barCategoryGap = barSpacing(values)+"%";
      }
      s.itemStyle = { ...record(s.itemStyle), borderRadius: 3 };
      // Native line downsampling and end-step are not bar semantics.
      delete s.step; delete s.sampling; delete s.areaStyle;
      if (horizontal) s.encode = { x: 1, y: 0 };
    }
    if (s.type === "line") {
      if (plan) {
        s.data = plan.data[index];
        s.sampling = "none";
      }
      if (has(values, "points")) {
        const visible=get(values,"points")===true&&!auxiliaryStatisticBoundary(source,series);
        // HA statistics explicitly use symbol:none; its line theme and
        // history series use symbolSize:1. Both defeat showSymbol alone.
        s.showSymbol=visible;
        s.symbol=visible?"circle":"none";
        if(visible){s.symbolSize=5;s.showAllSymbol=true;}
      }
      if (has(values, "smooth")) {
        s.smooth = get(values, "smooth");
        // ECharts can retain old options during updates. Explicitly disable
        // step interpolation in both modes so the toggle selects curved or straight lines.
        s.step = false;
      }
      if (has(values, "lineWidth")) s.lineStyle = { ...record(s.lineStyle), width: get(values, "lineWidth") };
      if (has(values, "fill") && style !== "filled") s.areaStyle = { ...record(s.areaStyle), opacity: Number(get(values, "fill")) / 100 };
    }
    const color = get(values, "color") ?? (series.length === 1 || singleStatisticBand ? values["palette.accent"] ?? values["palette.primary"] : undefined);
    if (typeof color === "string")paintSeries(source,s,color,singleStatisticBand,style==="filled");
    return s;
  });
}

interface Binding {
  host: ChartHost;
  values: Values;
  signature: string;
  options: ChartHost["_createOptions"];
  series: ChartHost["_getSeries"];
  ownOptions?: PropertyDescriptor;
  ownSeries?: PropertyDescriptor;
  ownZoom?: PropertyDescriptor;
  originalZoom?: () => boolean;
  patchedZoom?: () => boolean;
  patchedOptions: ChartHost["_createOptions"];
  patchedSeries: ChartHost["_getSeries"];
  horizontal(): boolean;
  pending: boolean;
  retry?: number;
  attempts: number;
  observer?: ResizeObserver;
  size?: string;
  aggregationLabel?: MoreInfoAggregationLabel;
}
export class NativeCharts {
  #bindings = new Map<HTMLElement, Binding>();
  #failed = new WeakSet<HTMLElement>();
  constructor(private changed: () => void) {}
  apply(elements: ReadonlySet<HTMLElement>, values: Values): { count: number; fallback: number } {
    const active = chartRequested(values);
    const filtered = Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith("charts.") || chartPaletteKeys.has(key)));
    for (const [element, binding] of this.#bindings) {
      if (!active || !elements.has(element) || !element.isConnected) this.#restore(binding);
    }
    let count = 0, fallback = 0;
    if (!active) return { count, fallback };
    for (const element of elements) {
      const host = element as ChartHost;
      const resolved = { ...filtered };
      // Only explicit palette/chart preferences may affect the series.
      // Native chart colors remain intact for unrelated overrides.
      const computed=getComputedStyle(host);
      const themeSignature=["--graph-color-1","--color-1","--primary-text-color","--secondary-text-color","--divider-color","--ha-card-background","--info-color"].map(key=>computed.getPropertyValue(key));
      const signature = JSON.stringify([resolved,themeSignature]);
      if (this.#failed.has(host) || !numericSeries(host.data) || typeof host._createOptions !== "function" || typeof host._getSeries !== "function" ||
        typeof host._setupChart !== "function") { fallback++; continue; }
      let binding = this.#bindings.get(host);
      if (!binding) {
        const originalOptions = host._createOptions, originalSeries = host._getSeries;
        const moreInfo = isMoreInfoStatistics(host);
        const aggregationLabel = moreInfo ? new MoreInfoAggregationLabel(host) : undefined;
        const infoPlan = (values: Values, horizontal: boolean) => {
          if (!moreInfo || !aggregationRequested(values)) return;
          const axis = asArray(host.options?.xAxis)[0];
          return moreInfoBand(asArray(host.data), values, {axis,pixels:Math.max(0,(horizontal?host.clientHeight:host.clientWidth)-64)});
        };
        const next: Binding = {
          host, values: resolved, signature, options: originalOptions, series: originalSeries,
          ownOptions: Object.getOwnPropertyDescriptor(host, "_createOptions"),
          ownSeries: Object.getOwnPropertyDescriptor(host, "_getSeries"),
          ownZoom: Object.getOwnPropertyDescriptor(host, "_hasZoomableXAxis"),
          originalZoom: host._hasZoomableXAxis,
          pending: false, attempts:0,
          aggregationLabel,
          horizontal: () => get(next.values, "style") === "horizontal-bars" &&
            (!!infoPlan(next.values,true) || supportsHorizontal(host.options ?? {}, host.data,
              typeof host._hasZoomableXAxis !== "function" || host.zoomSlider === "always" || host.zoomSlider === true ||
              !!host.highlight || !!host.selectMode && host.selectMode !== "none",
              (host.getRootNode() as ShadowRoot).host?.localName === "state-history-chart-line")),
          patchedOptions: () => {
            const options = originalOptions.call(host);
            const original=nativeChartInputs.get(host)??{};original.options=options;nativeChartInputs.set(host,original);
            const horizontal=next.horizontal();
            const info=infoPlan(next.values,horizontal);
            const styled=numericSeries(host.data) ? styleChartOptions(options,next.values,horizontal) : options;
            if(info){
              // HA's native formatter maps seriesIndex to the original statistic.
              // Preserve that mapping even though only the selected statistic is visible.
              const tooltip=record(styled.tooltip);
              const formatter=tooltip.formatter;
              if(typeof formatter==="function") styled.tooltip={...tooltip,formatter:(params:unknown,ticket:unknown)=>{
                const mapped=(Array.isArray(params)?params:[params]).map(p=>({...record(p),seriesIndex:info.originalIndex}));
                return formatter(mapped,ticket);
              }};
            }
            return styled;
          },
          patchedSeries: () => {
            const series = originalSeries.call(host);
            const original=nativeChartInputs.get(host)??{};original.series=series;nativeChartInputs.set(host,original);
            const horizontal=next.horizontal();
            const pixels=Math.max(0,(horizontal?host.clientHeight:host.clientWidth)-64);
            const info=infoPlan(next.values,horizontal);
            aggregationLabel?.update(info?.plan.minutes);
            if(info) {
              const styled=styleChartSeries([info.series],next.values,horizontal);
              return styled.map(s=>({...s,data:info.plan.data[0],...(s.type==="bar"?{barWidth:info.plan.width,barGap:"0%"}:{sampling:"none"})}));
            }
            return numericSeries(host.data) ? styleChartSeries(series, next.values, horizontal,
              {axis:asArray(host.options?.xAxis)[0],pixels},moreInfo&&isSingleStatisticBand(series)) : series;
          },
        };
        if (next.originalZoom) next.patchedZoom = () => !next.horizontal() && next.originalZoom!.call(host);
        try {
          host._createOptions = next.patchedOptions; host._getSeries = next.patchedSeries;
          if (next.patchedZoom) host._hasZoomableXAxis = next.patchedZoom;
          this.#bindings.set(host, next); binding = next;
          next.size = this.#size(host);
          next.observer = new ResizeObserver(() => {
            const size=this.#size(host);
            if(size===next.size)return;
            next.size=size;
            if(aggregationRequested(next.values)) this.#refresh(next);
          });
          next.observer.observe(host);
          this.#refresh(next);
        } catch { this.#restore(next, false); this.#failed.add(host); fallback++; continue; }
      } else if (binding.signature !== signature) {
        binding.values = resolved; binding.signature = signature; binding.attempts=0; this.#refresh(binding);
      }
      if (get(values, "style") === "horizontal-bars" && !binding.horizontal()) fallback++;
      else count++;
    }
    return { count, fallback };
  }
  #refresh(binding: Binding): void {
    if(this.#bindings.get(binding.host)!==binding||!binding.host.isConnected||binding.pending)return;
    // HA's _setupChart silently returns while another setup is in progress.
    // A palette change during that window used to be permanently lost.
    if(binding.host._loading||!binding.host.chart){
      if(binding.retry===undefined&&binding.attempts++<100)
        binding.retry=window.setTimeout(()=>{binding.retry=undefined;this.#refresh(binding);},50);
      return;
    }
    if(binding.retry!==undefined){clearTimeout(binding.retry);binding.retry=undefined;}
    binding.attempts=0;
    binding.pending = true;
    const signature = binding.signature;
    void Promise.resolve().then(() => binding.host._setupChart()).catch(() => {
      this.#failed.add(binding.host);
      this.#restore(binding);
    }).finally(() => {
      binding.pending = false;
      if (this.#bindings.get(binding.host) === binding && signature !== binding.signature) this.#refresh(binding);
      this.changed();
    });
  }
  #size(host: ChartHost):string {return Math.round(host.clientWidth/24)+":"+Math.round(host.clientHeight/24);}
  #restore(binding: Binding, refresh = true): void {
    const host = binding.host;
    if(binding.retry!==undefined)clearTimeout(binding.retry);
    binding.observer?.disconnect();
    binding.aggregationLabel?.clear();
    if (host._createOptions === binding.patchedOptions) {
      if (binding.ownOptions) Object.defineProperty(host, "_createOptions", binding.ownOptions);
      else Reflect.deleteProperty(host, "_createOptions");
    }
    if (host._getSeries === binding.patchedSeries) {
      if (binding.ownSeries) Object.defineProperty(host, "_getSeries", binding.ownSeries);
      else Reflect.deleteProperty(host, "_getSeries");
    }
    if (binding.patchedZoom && host._hasZoomableXAxis === binding.patchedZoom) {
      if (binding.ownZoom) Object.defineProperty(host, "_hasZoomableXAxis", binding.ownZoom);
      else Reflect.deleteProperty(host, "_hasZoomableXAxis");
    }
    nativeChartInputs.delete(host);
    this.#bindings.delete(host);
    if (refresh && host.isConnected && host.chart) void Promise.resolve().then(() => host._setupChart()).catch(() => undefined);
  }
  clear(): void { for (const binding of this.#bindings.values()) this.#restore(binding); }
}
