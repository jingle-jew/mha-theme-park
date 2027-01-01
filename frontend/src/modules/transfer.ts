import { sameValue } from "../draft";
import { setting, validValue, migrateGaugeExceptions, migrateScreensaverEntries, type Entries, type Entry } from "../registry";
import { moduleAvailable, moduleIds, moduleOf, type ModuleId } from "./registry";
import type { DocumentKey } from "../preferences";
import { cssNameForKey } from "../advanced/validation";
import { directPreference } from "../advanced/catalog";

export interface Preset {
  format: "mha-theme-park-preset";
  schemaVersion: 1;
  name: string;
  modules: Partial<Record<ModuleId, { preferences: Entries }>>;
  // Internal import metadata: an old cards-only preset contributes a
  // single migrated radius, not a complete shapes module.
  partialModules?: ModuleId[];
}

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

export function makePreset(name: string, entries: Entries, selected: readonly ModuleId[]): Preset {
  const modules: Preset["modules"] = {};
  for (const id of selected) {
    if (!moduleAvailable(id)) continue;
    const preferences = Object.fromEntries(Object.entries(entries).filter(([key]) => moduleOf(key) === id));
    if (Object.keys(preferences).length) modules[id] = { preferences };
  }
  return { format: "mha-theme-park-preset", schemaVersion: 1, name, modules };
}

const retiredGaugeStyles = new Map<string, string[]>([
  ["gauges.style", ["vertical-slider", "horizontal-slider"]],
  ["gauges.style.generic", ["vertical-slider", "horizontal-slider", "ring"]],
  ["gauges.style.temperature", ["capsule","digital"]],
  ["gauges.style.liquid", ["native","graduated","linear","immersion","tank","droplet"]],
  ["gauges.style.battery", ["ring"]],
  ["gauges.style.humidity", ["native","graduated","linear","ring","droplet"]],
]);

export function parsePreset(text: string): Preset {
  if (text.length > 500_000) throw Error("Preset too large");
  const data: unknown = JSON.parse(text);
  if (!object(data) || data.format !== "mha-theme-park-preset" || data.schemaVersion !== 1 ||
      typeof data.name !== "string" || data.name.length > 120 || !object(data.modules)) throw Error("Unsupported preset format or version");
  const modules: Preset["modules"] = {};
  let count = 0, custom = 0;
  let migratedCardRadius = false;
  let skippedGaugeStyle = false;
  for (const [id, section] of Object.entries(data.modules)) {
    if(id==="wall"){
      if(!object(section)||!object(section.preferences))throw Error("Invalid module: wall");
      if(!Object.hasOwn(data.modules,"screensaver")){
        const preferences=Object.fromEntries(Object.entries(migrateScreensaverEntries(section.preferences)).filter(([key])=>moduleOf(key)==="screensaver"));
        if(Object.keys(preferences).length)modules.screensaver={preferences};
      }
      continue;
    }
    if (!moduleIds.includes(id as ModuleId) || !object(section) || !object(section.preferences)) throw Error("Unknown module: " + id);
    const module = id as ModuleId;
    modules[module] ??= { preferences: {} };
    for (const [key, raw] of Object.entries(section.preferences)) {
      // Retired local screen-saver preference: ignore it in older exports.
      if (id === "screensaver" && key === "screensaver.wakeSensor") continue;
      const def = setting(key);
      // Ignore only retired styles so older presets keep their other settings.
      if (id === "gauges" && object(raw) && (key === "gauges.animateLiquid" ||
          (typeof raw.value === "string" && retiredGaugeStyles.get(key)?.includes(raw.value)))) {
        skippedGaugeStyle = true;
        continue;
      }
      const value = object(raw) ? migrateGaugeExceptions(key, raw.value) : undefined;
      const legacyRadius = id === "cards" && key === "shape.cards";
      if (++count > 800 || !def || (!legacyRadius && moduleOf(key) !== id) || !object(raw) ||
          Object.keys(raw).length !== 2 || !Object.hasOwn(raw, "value") ||
          (raw.apply !== "frontend" && raw.apply !== "dashboards") ||
          (def.application && raw.apply !== def.application) || !validValue(def, value) ||
          (def.type === "css" && ++custom > 200)) throw Error("Invalid preference: " + key);
      const destination = legacyRadius ? "shapes" : module;
      migratedCardRadius ||= legacyRadius;
      const preferences = (modules[destination] ??= { preferences: {} }).preferences;
      if (Object.hasOwn(preferences, key)) throw Error("Duplicate preference: " + key);
      preferences[key] = { value, apply: raw.apply };
    }
  }
  // A preset containing only removed styles must not reset the entire module.
  if (skippedGaugeStyle && modules.gauges && !Object.keys(modules.gauges.preferences).length) delete modules.gauges;
  for (const id of moduleIds) if (!moduleAvailable(id)) delete modules[id];
  return { format: "mha-theme-park-preset", schemaVersion: 1, name: data.name, modules,
    ...(migratedCardRadius && !Object.hasOwn(data.modules, "shapes") ? { partialModules: ["shapes"] as ModuleId[] } : {}) };
}

export interface TransferChange { key: string; before?: Entry; after?: Entry }
export function planImport(preset: Preset, selected: readonly ModuleId[], current: Entries, target: DocumentKey, replace: boolean): TransferChange[] {
  const incoming: Entries = {};
  for (const id of selected) {
    if (!moduleAvailable(id)) continue;
    const preferences = preset.modules[id]?.preferences;
    if (!preferences) continue;
    for (const [key, entry] of Object.entries(preferences)) {
      const def = setting(key)!;
      if ((def.device && target.owner !== "device") || (target.dashboard && def.application === "frontend")) {
        throw Error("Preference incompatible with destination: " + key);
      }
      incoming[key] = { ...entry, apply: target.owner === "device" ? def.application ?? "frontend" : target.dashboard ? "dashboards" : def.interfaceWide ? "frontend" : entry.apply };
    }
  }
  const keys = new Set(Object.keys(incoming));
  if (replace) for (const key of Object.keys(current)) {
    const id = moduleOf(key);
    if (id && moduleAvailable(id) && selected.includes(id) && preset.modules[id] && !preset.partialModules?.includes(id)) keys.add(key);
  }
  const changes = [...keys].sort().map(key => ({ key, before: current[key], after: incoming[key] }));
  const result = { ...current };
  for (const change of changes) {
    if (change.after) result[change.key] = change.after;
    else delete result[change.key];
  }
  if (Object.keys(result).filter(key => setting(key)?.type === "css").length > 200) throw Error("Limit of 200 advanced variables exceeded");
  return changes.filter(change => !sameValue(change.before, change.after));
}

export interface YamlReport {
  yaml: string;
  faithful: string[];
  approximate: string[];
  requiresMha: string[];
  references: string[];
}

/** Export only explicit direct theme tokens; never copy computed DOM styles. */
export function exportYaml(name: string, entries: Entries): YamlReport {
  const report: YamlReport = { yaml: "", faithful: [], approximate: [], requiresMha: [], references: [] };
  const base: Record<string, string> = {}, light: Record<string, string> = {}, dark: Record<string, string> = {};
  const ordered = Object.entries(entries).sort(([a], [b]) => Number(a.startsWith("advanced.css.")) - Number(b.startsWith("advanced.css.")));
  for (const [key, entry] of ordered) {
    const id = moduleOf(key);
    if (id && !moduleAvailable(id)) continue;
    const [pref, mode] = key.split("@");
    const definition = setting(key);
    if (typeof entry.value === "string" && (/var\(/i.test(entry.value) || definition?.type === "image")) report.references.push(key);
    if (id && entries["module." + id + ".suspended"]?.value === true) { report.requiresMha.push(key); continue; }
    if (key.startsWith("module.") || typeof entry.value !== "string") { report.requiresMha.push(key); continue; }
    const advanced = cssNameForKey(key);
    const token = advanced?.slice(2) ?? definition?.token;
    if (!token || (!advanced && directPreference("--" + token) !== pref)) { report.requiresMha.push(key); continue; }
    const output = mode === "dark" ? dark : mode === "light" ? light : base;
    output[token] = entry.value;
    // MHA also scopes tokens and adds derived variables; native export loses this context.
    if (entry.apply === "dashboards" || pref === "palette.primary" || pref === "palette.secondaryBackground" || pref === "palette.onPrimary") report.approximate.push(key);
    else report.faithful.push(key);
  }
  const lines = ["# myHA Theme Park — Exportable variables only. The source theme is not included.", JSON.stringify(name || "MHA export") + ":"];
  const write = (values: Record<string, string>, indent: string) =>
    Object.entries(values).sort(([a], [b]) => a.localeCompare(b)).forEach(([key, value]) => lines.push(indent + JSON.stringify(key) + ": " + JSON.stringify(value)));
  write(base, "  ");
  if (Object.keys(light).length || Object.keys(dark).length) {
    lines.push("  modes:");
    if (Object.keys(light).length) { lines.push("    light:"); write(light, "      "); }
    if (Object.keys(dark).length) { lines.push("    dark:"); write(dark, "      "); }
  }
  if (lines.length === 2) lines[1] += " {}";
  report.yaml = lines.join("\n") + "\n";
  return report;
}
