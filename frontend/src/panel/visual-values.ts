import type { Definition, Value } from "../registry";

// Presentation only: the preference registry and renderer keep their units.
export function visualRange(id: string, def: Definition, raw: unknown) {
  const key = id.split("@")[0]!;
  const min = def.min!, max = def.max!;
  const blur = def.type === "length" && /blur$/i.test(key);
  // Preserve existing screen saver presets: this one legacy key stores transparency.
  const legacyTransparency = key === "screensaver.backgroundTransparency";
  const opacity = /opacity$/i.test(key) || key === "charts.fill";
  const percent = blur || opacity || legacyTransparency;
  const number = typeof raw === "number" ? raw : typeof raw === "string" && /^\s*\d+(?:\.\d+)?(?:\s*px|\s*%)?\s*$/.test(raw) ? parseFloat(raw) : NaN;
  const fallback = opacity || key === "dialog.brightness" ? 100 : min;
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
  const actual = clamp(Number.isFinite(number) ? number : fallback, min, max);
  const presented = legacyTransparency ? 100 - actual : blur ? actual / max * 100 : actual;
  const lineWidth = key === "charts.lineWidth";
  return {
    min: percent ? 0 : min,
    max: percent ? 100 : max,
    step: percent || ["screensaver.clockSize","screensaver.backgroundTransparency","screensaver.dim"].includes(key) ? 5 : lineWidth ? .5 : 1,
    value: lineWidth ? Math.round(presented*2)/2 : Math.round(presented),
    display: Number(presented.toFixed(2)),
    suffix: percent ? "%" : def.type === "length" || def.suffix === "px" ? "" : def.suffix ?? "",
    known: Number.isFinite(number) && number >= min && number <= max,
    store(next: number): Value {
      const actual = clamp(legacyTransparency ? 100-next : blur ? next*max/100 : next,min,max);
      const n = blur ? Math.round(actual*100)/100 : lineWidth ? Math.round(actual*2)/2 : Math.round(actual);
      return def.type === "length" ? n+"px" : n;
    },
  };
}
