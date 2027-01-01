import { families, type Family } from "./adapters/gauges/classification";
import source from "../../custom_components/mha_theme_park/registry.json";
import { cssNameForKey, validCssValue } from "./advanced/validation";

export type Application = "dashboards" | "frontend";
export type Definition = {
  label: string;
  group: string;
  type: "boolean" | "number" | "length" | "color" | "enum" | "text" | "image" | "dashboards" | "icons" | "names" | "colors" | "gauge-families" | "time" | "sensor" | "weather" | "css";
  application?: Application;
  interfaceWide?: true;
  device?: true;
  modes?: true;
  token?: string;
  min?: number;
  max?: number;
  choices?: readonly string[];
  suffix?: string;
};

export const definitions: Readonly<Record<string, Definition>> = source as typeof source & Record<string, Definition>;
export const sections = {
  appearance: ["Palette", "Shapes", "Cards", "Background"],
  interface: ["Floating frame", "Dialogs", "Native pages", "Sidebar", "Header", "Tabs and title", "Controls", "Icons", "Screensaver"],
  scope: [],
} as const;

export type PreferenceMap = Record<string, string>;
export type Value = string | number | boolean | string[] | PreferenceMap;
export interface Entry { value: Value; apply: Application }
export type Entries = Record<string, Entry>;
export type Values = Record<string, Value>;
export type Mode = "light" | "dark";

export const dashboardPattern = /^[a-z0-9][a-z0-9_-]{0,99}$/;
const colorPattern = /^(?:#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|transparent)$/i;
const iconPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}:[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/;
const mapPattern = /^[a-zA-Z0-9][a-zA-Z0-9 _.:/()-]{0,99}$/;
const lengthPattern = /^(?:0|[0-9]{1,3}(?:\.[0-9]{1,2})?px)$/;
const imageBadCharacters = /[^!-~]|["'\\()<>]/;

export function setting(key: string): Definition | undefined {
  const [base, mode, extra] = key.split("@");
  const name = base && cssNameForKey(base);
  const definition: Definition | undefined = base && Object.hasOwn(definitions, base) ? definitions[base] :
    name ? { label: name, group: "Advanced", type: "css", modes: true } : undefined;
  if (!definition || extra !== undefined || (mode !== undefined && (!definition.modes || !["light", "dark"].includes(mode)))) return;
  return definition;
}

export function imageUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 1500 || imageBadCharacters.test(value) || value.startsWith("//")) return false;
  if (value.startsWith("/")) return true;
  if (!value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validValue(def: Definition, value: unknown): value is Value {
  switch (def.type) {
    case "css": return validCssValue(value);
    case "boolean": return typeof value === "boolean";
    case "length":
    case "number": {
      const number = def.type === "length" && typeof value === "string" && lengthPattern.test(value) ? parseFloat(value) : value;
      return (def.type !== "length" || typeof value === "string") && typeof number === "number" &&
        Number.isFinite(number) && number >= def.min! && number <= def.max!;
    }
    case "color": return typeof value === "string" && colorPattern.test(value) && !value.includes("\n") && (value.startsWith("#") || value === "transparent");
    case "enum": return typeof value === "string" && !!def.choices?.includes(value);
    case "text": return typeof value === "string" && /\S/u.test(value) &&
      !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value) && Array.from(value).length <= def.max!;
    case "image": return imageUrl(value);
    case "time": return typeof value === "string" && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value) && value.length === 5;
    case "sensor": return typeof value === "string" && /^binary_sensor\.[a-z0-9_]{1,100}$/.test(value) && !value.includes("\n");
    case "weather": return typeof value === "string" && /^weather\.[a-z0-9_]{1,100}$/.test(value) && !value.includes("\n");
    case "dashboards": return Array.isArray(value) && value.length <= 100 && new Set(value).size === value.length &&
      value.every((item) => typeof item === "string" && dashboardPattern.test(item) && !item.includes("\n"));
    case "gauge-families":
      return !!value && typeof value === "object" && !Array.isArray(value) &&
        Object.entries(value).length <= 50 && Object.entries(value).every(([key, family]) =>
          /^[a-z0-9_]+\.[a-z0-9_]+(?:\.[a-z0-9_]+)?$/.test(key) && key.length<=150 &&
          typeof family==="string" && families.includes(family as Family));
    case "names":
    case "icons":
    case "colors":
      return !!value && typeof value === "object" && !Array.isArray(value) &&
        Object.entries(value).length <= 50 && Object.entries(value).every(([key, item]) =>
          mapPattern.test(key) && !key.includes("\n") && !["constructor", "prototype"].includes(key) &&
          (def.type === "names" ? typeof item === "string" && !!item.trim() && Array.from(item).length <= 100 && !/[\x00-\x1f\x7f]/.test(item) :
           def.type === "icons" ? typeof item === "string" && iconPattern.test(item) && !item.includes("\n") : validValue({ ...def, type: "color" }, item)));
  }
}

// Preserve explicit exceptions when loading older browser data or presets.
export function migrateGaugeExceptions(key: string, value: unknown): unknown {
  if (key !== "gauges.exceptions" || !value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([id, family]) =>
    [id, family === "liquid" || family === "humidity" ? "generic" : family]));
}

export function sanitizeEntries(input: unknown, device: boolean, dashboard: boolean): Entries {
  const entries: Entries = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return entries;
  let cssCount = 0;
  for (const [key, entry] of Object.entries(input)) {
    const def = setting(key);
    if (!def || (def.device && !device) || !entry || typeof entry !== "object") continue;
    const apply = entry.apply;
    if (apply !== "dashboards" && apply !== "frontend") continue;
    if ((def.application && apply !== def.application) || (dashboard && apply !== "dashboards")) continue;
    const value = migrateGaugeExceptions(key, entry.value);
    if (validValue(def, value) && (def.type !== "css" || ++cssCount <= 200)) entries[key] = { value, apply: def.interfaceWide && !dashboard ? "frontend" : apply };
  }
  return entries;
}

/** Upgrade only retained local preferences. Old wall presentation controls
 * never take effect again. New entries win; an old inactive saver stays off. */
export function migrateScreensaverEntries(input: unknown): Entries {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const old = input as Record<string,{value?:unknown} | undefined>;
  const result = sanitizeEntries(input,true,false);
  const names:Record<string,string> = {
    "wall.saverDelay":"screensaver.delay","wall.saverClock":"screensaver.clock",
    "wall.saverDim":"screensaver.dim","wall.saverKind":"screensaver.kind",
    "wall.saverColor":"screensaver.color","wall.saverEnd":"screensaver.end",
    "wall.saverImage":"screensaver.image",
  };
  const legacy = Object.keys(old).some(key=>key.startsWith("wall.saver"));
  if (!legacy) return result;
  // A modern document is authoritative, even if an older client left keys.
  if (Object.keys(result).some(key=>key.startsWith("screensaver.")||key==="module.screensaver.suspended")) return result;
  for (const [from,to] of Object.entries(names)) {
    const value=old[from]?.value;
    if(validValue(definitions[to]!,value))result[to]={value,apply:"frontend"};
  }
  result["module.screensaver.suspended"]={value:old["module.wall.suspended"]?.value===true||
    old["wall.enabled"]?.value!==true||old["wall.saver"]?.value!==true,apply:"frontend"};
  if(!result["screensaver.clock"])result["screensaver.clock"]={value:false,apply:"frontend"};
  return result;
}

export function svgOrCssImage(value: unknown): string | undefined {
  return imageUrl(value) ? `url("${value}")` : undefined;
}

export function makeBackground(kind: Value | undefined, color: Value | undefined, end: Value | undefined, image: Value | undefined, angle: Value = 135): string | undefined {
  switch (kind) {
    case "solid": return typeof color === "string" ? color : undefined;
    case "gradient":
      return typeof color === "string" && typeof end === "string" ? `linear-gradient(${angle}deg, ${color}, ${end})` : undefined;
    case "image": return svgOrCssImage(image);
    default: return undefined;
  }
}
