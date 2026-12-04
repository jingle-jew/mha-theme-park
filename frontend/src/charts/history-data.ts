import type { Hass } from "../ha";

export interface Sample {
  time: number;
  value: number | null;
  state?: string;
  end?: number;
  min?: number;
  max?: number;
}
export interface Series {
  id: string;
  label: string;
  unit: string;
  kind: "numeric" | "state";
  samples: Sample[];
}
export interface HistoryState {
  s: string;
  lu: number;
  a?: Record<string, unknown>;
}
export interface StatisticMeta {
  statistic_id: string;
  name?: string;
  unit_of_measurement?: string;
  statistics_unit_of_measurement?: string;
}
export type StatisticField = "mean" | "state" | "sum" | "change" | "min" | "max";
export interface Statistic {
  start: number;
  end?: number;
  mean?: number | null;
  state?: number | null;
  sum?: number | null;
  change?: number | null;
  min?: number | null;
  max?: number | null;
}

function numeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

export function historySeries(data: Record<string, HistoryState[]>, hass: Pick<Hass, "states">): Series[] {
  const result: Series[] = [];
  for (const [id, states] of Object.entries(data)) {
    const label = String(hass.states[id]?.attributes.friendly_name ?? id);
    const domain = id.split(".")[0];
    const numbers = !["binary_sensor", "input_boolean", "input_select", "select", "switch", "automation", "person", "zone"].includes(domain ?? "") &&
      states.some(({ s }) => numeric(s) !== null);
    const series = new Map<string, Series>();
    let unit = "";
    let previous: Series | undefined;
    for (const state of states) {
      const time = Number(state.lu) * 1000;
      if (!Number.isFinite(time)) continue;
      if (state.a) unit = typeof state.a.unit_of_measurement === "string" ? state.a.unit_of_measurement : "";
      const value = numeric(state.s);
      const missing = state.s === "unknown" || state.s === "unavailable";
      const kind = numbers && (value !== null || missing) ? "numeric" : "state";
      const key = `${kind}:${unit}`;
      const track: Series = series.get(key) ?? { id, label, unit, kind, samples: [] };
      if (previous && previous !== track && previous.kind === "numeric") previous.samples.push({ time, value: null });
      track.samples.push({ time, value, state: state.s });
      series.set(key, track);
      previous = track;
    }
    for (const track of series.values()) if (track.samples.length) result.push(track);
  }
  return result;
}

export const statisticFields = ["mean", "state", "sum", "change", "min", "max"] as const;
export function availableStatistics(data: Record<string, Statistic[]>): StatisticField[] {
  return statisticFields.filter((field) => Object.values(data).some((rows) => rows.some((row) => numeric(row[field]) !== null)));
}
export function statisticSeries(data: Record<string, Statistic[]>, metadata: StatisticMeta[], selected?: StatisticField): Series[] {
  const series: Series[] = [];
  for (const [id, records] of Object.entries(data)) {
    const info = metadata.find((item) => item.statistic_id === id);
    const field = selected ?? availableStatistics({ [id]: records })[0];
    if (!field) continue;
    const samples: Sample[] = [];
    for (const record of records) {
      if (!Number.isFinite(record.start)) continue;
      const low = numeric(record.min);
      const high = numeric(record.max);
      const end = typeof record.end === "number" && record.end >= record.start ? record.end : undefined;
      if (end === undefined || !Number.isFinite(end)) {
        const time = record.start;
        samples.push({ time, value: numeric(record[field]) });
      } else {
        const point: Sample = { time: record.start, end, value: numeric(record[field]) };
        if (low !== null && high !== null && high >= low) {
          point.min = low;
          point.max = high;
        }
        samples.push(point);
      }
    }
    if (samples.length) series.push({
      id, label: info?.name || id, unit: info?.unit_of_measurement ?? info?.statistics_unit_of_measurement ?? "", kind: "numeric", samples,
    });
  }
  return series;
}

export function supportsBand(series: Series): boolean {
  return series.kind === "numeric" && series.samples.some(({ min, max, end, time }) => min !== undefined && max !== undefined && end !== undefined && end > time);
}

export function groupUnits(series: Series[]): Series[][] {
  const groups = new Map<string, Series[]>();
  for (const item of series) {
    const key = item.kind === "numeric" ? item.unit : item.id;
    const group = groups.get(`${item.kind}:${key}`) ?? [];
    group.push(item);
    groups.set(`${item.kind}:${key}`, group);
  }
  return [...groups.values()];
}

export function segments(samples: Sample[]): Sample[][] {
  const groups: Sample[][] = [];
  let part: Sample[] = [];
  for (const sample of samples) {
    const previous = part.at(-1);
    if (sample.value === null || (previous?.end !== undefined && sample.time > previous.end)) {
      if (part.length) groups.push(part);
      part = [];
    }
    if (sample.value !== null) part.push(sample);
  }
  if (part.length) groups.push(part);
  return groups;
}

/** Reduce drawing cost while retaining both extrema and gaps. */
export function drawingPoints(part: Sample[], limit = 900): Sample[] {
  if (part.length <= limit) return part;
  const reduced: Sample[] = [];
  const bucket = Math.ceil(part.length / Math.max(1, Math.floor(limit / 2)));
  for (let offset = 0; offset < part.length; offset += bucket) {
    let low = offset;
    let high = offset;
    for (let cursor = offset + 1; cursor < Math.min(offset + bucket, part.length); cursor++) {
      if (part[cursor]!.value! < part[low]!.value!) low = cursor;
      if (part[cursor]!.value! > part[high]!.value!) high = cursor;
    }
    reduced.push(part[Math.min(low, high)]!);
    if (low !== high) reduced.push(part[Math.max(low, high)]!);
  }
  if (reduced[0] !== part[0]) reduced.unshift(part[0]!);
  if (reduced.at(-1) !== part.at(-1)) reduced.push(part.at(-1)!);
  return reduced;
}
