import type { PreferenceMap, Values } from "../registry";

export const chartStyles = ["classic", "soft", "glow", "minimal", "step", "bars", "columns", "band"] as const;
export type ChartStyle = typeof chartStyles[number];

export interface ChartProfile {
  style?: ChartStyle;
  width?: number;
  fill?: number;
  gradient?: boolean;
  glow?: number;
  grid?: boolean;
  endpoints?: boolean;
  rounding?: number;
  timeAxis?: boolean;
  animation?: boolean;
  motion?: boolean;
  colors?: PreferenceMap;
}

export function chartProfile(values: Values, reduced: boolean): ChartProfile {
  const profile: ChartProfile = {};
  const style = values["chart.style"] as ChartStyle | undefined;
  if (style && chartStyles.includes(style)) profile.style = style;
  for (const key of ["width", "fill", "glow", "rounding"] as const) {
    const value = values[`chart.${key}`];
    if (typeof value === "number") profile[key] = value;
  }
  for (const key of ["gradient", "grid", "endpoints", "timeAxis", "motion"] as const) {
    const value = values[`chart.${key}`];
    if (typeof value === "boolean") profile[key] = value;
  }
  if (typeof values["chart.animate"] === "boolean") profile.animation = values["chart.animate"];
  if (values["chart.colors"] && typeof values["chart.colors"] === "object") profile.colors = values["chart.colors"] as PreferenceMap;
  if (reduced || profile.motion === false) profile.animation = false;
  return profile;
}

export function chartLineDefaults(style?: ChartStyle): { width?: number; fill?: number; glow?: number; grid?: boolean } {
  if (style === "soft") return { width: 3, fill: 16 };
  if (style === "glow") return { width: 3, glow: 10 };
  if (style === "minimal") return { width: 1, grid: false };
  if (style === "band") return { fill: 25 };
  return {};
}

export function seriesColor(profile: ChartProfile, ...keys: (string | undefined)[]): string | undefined {
  const colors = profile.colors;
  for (const key of keys) if (key && colors && Object.hasOwn(colors, key)) return colors[key];
  return undefined;
}
