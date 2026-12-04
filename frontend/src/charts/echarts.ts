import { chartLineDefaults, seriesColor, type ChartProfile, type ChartStyle } from "./profile";

type Dictionary = Record<string, unknown>;
interface Series extends Dictionary {
  type?: string;
  id?: string;
  name?: string;
  data?: unknown[];
  lineStyle?: Dictionary;
  itemStyle?: Dictionary;
  areaStyle?: Dictionary;
  color?: unknown;
  step?: boolean | string;
}
interface Axis extends Dictionary { type?: string; splitLine?: Dictionary; axisLabel?: Dictionary }
interface Option extends Dictionary {
  series?: Series[] | Series;
  xAxis?: Axis[] | Axis;
  yAxis?: Axis[] | Axis;
}

export function arrayOf<T>(value: T[] | T | undefined): T[] {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function axisOptions(axis: Axis[] | Axis | undefined, update: (axis: Axis) => Axis): Axis[] | Axis | undefined {
  return Array.isArray(axis) ? axis.map(update) : axis ? update(axis) : undefined;
}

function hasData(series: Series): boolean {
  return Array.isArray(series.data) && series.data.some((point: unknown) => {
    const data = Array.isArray(point) ? point : (point as { value?: unknown[] } | undefined)?.value;
    return Array.isArray(data) && data[1] != null && Number.isFinite(Number(data[1]));
  });
}

function nativeBands(series: Series[]): Set<string> {
  const lower = new Set(series.filter((item) => item.id?.endsWith("-min") && item.stack && hasData(item)).map((item) => item.id!.slice(0, -4)));
  return new Set(series.filter((item) => item.id?.endsWith("-max") && item.stack && item.areaStyle && hasData(item))
    .map((item) => item.id!.slice(0, -4)).filter((id) => lower.has(id)));
}

function compatibleStyle(style: ChartStyle | undefined, series: Series[], option: Option): ChartStyle | undefined {
  if (style === "band") return nativeBands(series).size ? style : undefined;
  if (style === "bars") return arrayOf(option.yAxis).some((axis) => axis.type === "category") && series.some((item) => item.type === "bar") ? style : undefined;
  if (style === "columns") {
    return arrayOf(option.xAxis).some((axis) => axis.type === "time" || axis.type === "category") &&
      series.some((item) => item.type === "bar" || !item.stack && item.type === "line" && hasData(item)) ? style : undefined;
  }
  return series.some((item) => item.type === "line" && !item.stack) ? style : undefined;
}

function area(profile: ChartProfile, native: Dictionary | undefined, color: unknown, fill?: number): Dictionary | undefined {
  if (fill === undefined && profile.gradient === undefined) return native;
  const result: Dictionary = { ...native };
  if (fill !== undefined) result.opacity = fill / 100;
  if (profile.gradient && typeof color === "string") result.color = {
    type: "linear", x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [{ offset: 0, color }, { offset: 1, color: "transparent" }],
  };
  else if (profile.gradient === false && color !== undefined) result.color = color;
  return result;
}

function endpoint(series: Series): number {
  if (!series.data) return -1;
  for (let index = series.data.length - 1; index >= 0; index--) {
    const point = series.data[index];
    const data = Array.isArray(point) ? point : (point as { value?: unknown[] } | undefined)?.value;
    if (Array.isArray(data) && data[1] != null && Number.isFinite(Number(data[1]))) return index;
  }
  return -1;
}

export function customizeOption(option: Option, profile: ChartProfile, fallbackColor: string): { option: Option; supported: boolean } {
  const original = arrayOf(option.series);
  if (!original.length || !original.some((item) => item.type === "line" || item.type === "bar") ||
      original.some((item) => item.type && !["line", "bar"].includes(item.type))) {
    return { option, supported: false };
  }
  const style = compatibleStyle(profile.style, original, option);
  const presets = chartLineDefaults(style);
  const grid = profile.grid ?? presets.grid;
  const gradient = profile.gradient;
  const bands = style === "band" ? nativeBands(original) : undefined;
  const result: Option = { ...option };
  if (profile.animation !== undefined) result.animation = profile.animation;
  if (profile.motion !== undefined) result.animationDurationUpdate = profile.motion ? 260 : 0;
  if (grid !== undefined && option.yAxis) {
    result.yAxis = axisOptions(option.yAxis, (axis) => ({ ...axis, splitLine: { ...axis.splitLine, show: grid } }));
  }
  if (profile.timeAxis !== undefined && option.xAxis) {
    result.xAxis = axisOptions(option.xAxis, (axis) => axis.type === "time" ?
      { ...axis, axisLabel: { ...axis.axisLabel, show: profile.timeAxis } } : axis);
  }
  result.series = original.map((series) => {
    const override = seriesColor(profile, series.id, series.id?.replace(/-(min|max|mean|sum|state|change)$/, ""), series.name);
    const color = override ?? series.color ?? fallbackColor;
    const item = override ? { ...series, color: override, itemStyle: { ...series.itemStyle, color: override } } : { ...series };
    if ((style === "columns" && item.type === "line" && !item.stack) || item.type === "bar") {
      if (item.type !== "bar") {
        item.type = "bar";
        delete item.areaStyle;
        delete item.sampling;
      }
      const rounding = profile.rounding ?? (style === "bars" || style === "columns" ? 3 : undefined);
      item.itemStyle = {
        ...item.itemStyle,
        ...(rounding !== undefined ? { borderRadius: rounding } : {}),
        ...(gradient ? { color: area(profile, undefined, color)?.color } : {}),
      };
      return item;
    }
    if (item.type !== "line") return item;
    const existing = item.lineStyle;
    if (!item.stack) {
      if (style === "soft") item.smooth = 0.35;
      if (style === "classic" || style === "minimal" || style === "step") item.smooth = false;
      if (style === "step") item.step = "end";
      if ((style === "classic" || style === "soft" || style === "minimal") && item.step) item.step = false;
    }
    const width = profile.width ?? presets.width;
    const glow = profile.glow ?? presets.glow;
    if (width !== undefined || glow !== undefined || override !== undefined) {
      item.lineStyle = {
        ...existing,
        ...(width !== undefined ? { width } : {}),
        ...(glow !== undefined ? { shadowBlur: glow, shadowColor: color } : {}),
        ...(override ? { color: override } : {}),
      };
    }
    if (!item.stack) {
      const fill = profile.fill ?? presets.fill;
      if (fill !== undefined || gradient !== undefined) item.areaStyle = area(profile, item.areaStyle, color, fill);
    } else if (item.id?.endsWith("-max") && bands?.has(item.id.slice(0, -4))) {
      item.areaStyle = area(profile, item.areaStyle, color, profile.fill ?? presets.fill);
    }
    if (profile.endpoints !== undefined && !item.stack) {
      item.showSymbol = profile.endpoints;
      if (profile.endpoints) {
        const last = endpoint(item);
        item.symbol = "circle";
        item.symbolSize = (_value: unknown, point: { dataIndex: number }) => point.dataIndex === last ? 6 : 0;
      }
    }
    return item;
  });
  return { option: result, supported: profile.style === undefined || style !== undefined };
}

interface NativeChart {
  setOption(option: Option, options?: Dictionary | boolean, lazy?: boolean): void;
  getOption(): Option;
  isDisposed?(): boolean;
}

interface NativeElement extends HTMLElement {
  chart?: NativeChart;
  _createOptions?: () => Option;
  _getSeries?: () => Series[];
  updateComplete?: Promise<boolean>;
}

function copyInteractions(next: Option, previous: Option): Option {
  const zoom = arrayOf(previous.dataZoom as Dictionary[] | undefined);
  const oldLegend = arrayOf(previous.legend as Dictionary[] | undefined);
  if (next.dataZoom && zoom.length) {
    next.dataZoom = arrayOf(next.dataZoom as Dictionary[]).map((item, index) => {
      const old = zoom[index];
      return old ? { ...item, start: old.start, end: old.end } : item;
    });
  }
  if (next.legend && oldLegend.length) {
    next.legend = arrayOf(next.legend as Dictionary[]).map((item, index) => ({
      ...item, ...(oldLegend[index]?.selected ? { selected: oldLegend[index]?.selected } : {}),
    }));
  }
  return next;
}

export class NativeChartEffect {
  #chart?: NativeChart;
  #original?: NativeChart["setOption"];
  #wrapper?: NativeChart["setOption"];
  #profile?: ChartProfile;
  #base?: Option;
  #motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  status: "actif" | "repli natif" | "cible absente" = "cible absente";

  constructor(private element: NativeElement, private changed: () => void) {
    element.addEventListener("chart-setup", this.#setup);
    void element.updateComplete?.then(this.#setup).catch(() => undefined);
  }

  #setup = (): void => {
    if (this.#profile && this.#chart !== this.element.chart) this.apply(this.#profile, true);
    this.changed();
  };

  #readNative(): Option | undefined {
    if (!this.element._createOptions || !this.element._getSeries) return undefined;
    return { ...this.element._createOptions(), series: this.element._getSeries() };
  }

  apply(profile: ChartProfile, force = false): void {
    const chart = this.element.chart;
    if (!chart || chart.isDisposed?.()) {
      this.#profile = profile;
      return;
    }
    if (!force && this.#chart === chart && this.#profile === profile) return;
    if (this.#chart !== chart) {
      this.#restoreMethod();
      this.#chart = chart;
      this.#original = chart.setOption;
      this.#wrapper = (option, options, lazy) => {
        const original = this.#original;
        if (!original || !this.#profile) return;
        try {
          const base = { ...this.#base, ...option };
          // Series-less native operations such as zoom must keep their normal semantics.
          if (!option.series && !option.xAxis && !option.yAxis && option.animation === undefined) {
            original.call(chart, option, options, lazy);
            return;
          }
          const next = this.#transform(base, this.#profile);
          const patch: Option = { ...option };
          if (option.series) patch.series = next.series;
          if (option.xAxis) patch.xAxis = next.xAxis;
          if (option.yAxis) patch.yAxis = next.yAxis;
          if (next.animation !== undefined) patch.animation = next.animation;
          if (next.animationDurationUpdate !== undefined) patch.animationDurationUpdate = next.animationDurationUpdate;
          this.#base = base;
          original.call(chart, patch, options, lazy);
        } catch {
          this.status = "repli natif";
          original.call(chart, option, options, lazy);
        }
      };
      chart.setOption = this.#wrapper;
    }
    this.#profile = profile;
    const original = this.#original!;
    try {
      this.#base = this.#readNative();
      if (!this.#base) throw Error("Native chart options unavailable");
      const next = this.#transform(this.#base, profile);
      original.call(chart, copyInteractions({ ...next }, chart.getOption()), { notMerge: true });
    } catch {
      this.status = "repli natif";
      if (this.#base) original.call(chart, this.#base, { notMerge: true });
    }
  }

  #transform(option: Option, profile: ChartProfile): Option {
    const color = getComputedStyle(this.element).getPropertyValue("--primary-color").trim() || "#438dcb";
    const styled = customizeOption(option, this.#motionQuery.matches ? { ...profile, animation: false } : profile, color);
    this.status = styled.supported ? "actif" : "repli natif";
    return styled.option;
  }

  #restoreMethod(): void {
    if (this.#chart?.setOption === this.#wrapper && this.#original) this.#chart!.setOption = this.#original;
  }

  dispose(): void {
    this.element.removeEventListener("chart-setup", this.#setup);
    const chart = this.#chart;
    this.#restoreMethod();
    const original = this.#original;
    this.#profile = undefined;
    if (!chart || !original || chart.isDisposed?.() || !this.element.isConnected) return;
    try {
      const base = this.#readNative();
      if (base) original.call(chart, copyInteractions(base, chart.getOption()), { notMerge: true });
    } catch { /* Home Assistant owns and can reinitialize this instance. */ }
  }
}
