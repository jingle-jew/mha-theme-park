import { describe, expect, it } from "vitest";
import { exportYaml, makePreset, parsePreset, planImport } from "../src/modules/transfer";
import { gaugesAvailable } from "../src/modules/availability";
import type { Entries } from "../src/registry";

const entries: Entries = {
  "cards.opacity": { value: 0, apply: "dashboards" },
  "sidebar.floating": { value: false, apply: "frontend" },
  "palette.primary@dark": { value: "#123456", apply: "frontend" },
  "advanced.css.--my-radius": { value: "var(--ha-card-border-radius)", apply: "frontend" },
};
describe("preset transfer", () => {
  it("excludes unavailable experimental modules from transfers without deleting stored values",()=>{
    const preferences:Entries={"gauges.style":{value:"graduated",apply:"frontend"}};
    const raw={format:"mha-theme-park-preset" as const,schemaVersion:1 as const,name:"dev",modules:{gauges:{preferences}}};
    const parsed=parsePreset(JSON.stringify(raw));
    expect(Object.hasOwn(parsed.modules,"gauges")).toBe(gaugesAvailable);
    expect(Object.hasOwn(makePreset("dev",preferences,["gauges"]).modules,"gauges")).toBe(gaugesAvailable);
    expect(planImport(raw,["gauges"],{}, {owner:"device",dashboard:""},false)).toHaveLength(gaugesAvailable?1:0);
    expect(planImport({...raw,modules:{gauges:{preferences:{}}}},["gauges"],preferences,{owner:"device",dashboard:""},true)).toHaveLength(gaugesAvailable?1:0);
    expect(preferences["gauges.style"]?.value).toBe("graduated");
    expect(exportYaml("dev",preferences).requiresMha.includes("gauges.style")).toBe(gaugesAvailable);
  });
  it("migrates old card radius exports without deleting other shape settings", () => {
    const radius = {value:"30px",apply:"frontend"};
    const legacy = {format:"mha-theme-park-preset",schemaVersion:1,name:"old",modules:{cards:{preferences:{"shape.cards":radius,"cards.opacity":entries["cards.opacity"]}}}};
    const preset = parsePreset(JSON.stringify(legacy));
    expect(preset.modules.shapes?.preferences).toEqual({"shape.cards":radius});
    expect(preset.modules.cards?.preferences).toEqual({"cards.opacity":entries["cards.opacity"]});
    expect(planImport(preset,["shapes"],{"shape.buttons":{value:"16px",apply:"frontend"}},{owner:"personal",dashboard:""},true)).toEqual([{key:"shape.cards",before:undefined,after:radius}]);
    expect(makePreset("new",{"shape.cards":{value:"30px",apply:"frontend"}},["cards"]).modules).toEqual({});
    expect(makePreset("new",{"shape.cards":{value:"30px",apply:"frontend"}},["shapes"]).modules.shapes?.preferences).toEqual({"shape.cards":radius});
    expect(() => parsePreset(JSON.stringify({...legacy,modules:{...legacy.modules,shapes:{preferences:{"shape.cards":radius}}}}))).toThrow();
  });
  it("ignores the retired wake sensor in older screen saver presets",()=>{
    const preferences={"screensaver.delay":{value:30,apply:"frontend"},"screensaver.wakeSensor":{value:"binary_sensor.motion",apply:"frontend"}};
    const preset=parsePreset(JSON.stringify({format:"mha-theme-park-preset",schemaVersion:1,name:"old",modules:{screensaver:{preferences}}}));
    expect(preset.modules.screensaver?.preferences).toEqual({"screensaver.delay":preferences["screensaver.delay"]});
  });
  it("roundtrips selected modules and explicit false and zero", () => {
    const preset = makePreset("test", entries, ["cards", "sidebar"]);
    expect(parsePreset(JSON.stringify(preset))).toEqual(preset);
    expect(Object.keys(preset.modules)).toEqual(["cards", "sidebar"]);
    expect(preset.modules.cards?.preferences["cards.opacity"]?.value).toBe(0);
  });
  it("rejects malformed or misplaced preferences before staging", () => {
    const preset = makePreset("test", entries, ["cards"]);
    expect(() => parsePreset(JSON.stringify({ ...preset, schemaVersion: 2 }))).toThrow();
    expect(() => parsePreset(JSON.stringify({ ...preset, modules: { sidebar: preset.modules.cards } }))).toThrow();
  });
  it("replaces only selected modules and retains other entries", () => {
    const preset = makePreset("test", entries, ["sidebar"]);
    const current: Entries = { "cards.opacity": entries["cards.opacity"]!, "sidebar.title": { value: "Test", apply: "frontend" } };
    expect(planImport(preset, ["sidebar"], current, { owner: "personal", dashboard: "" }, true).map(change => change.key))
      .toEqual(["sidebar.floating", "sidebar.title"]);
    expect(planImport(preset, ["sidebar"], current, { owner: "personal", dashboard: "home" }, false)[0]?.after?.apply).toBe("dashboards");
  });
  it("exports native YAML and discloses omitted effects", () => {
    const report = exportYaml("MHA test", entries);
    expect(report.yaml).toContain('"primary-color": "#123456"');
    expect(report.yaml).toContain('"my-radius": "var(--ha-card-border-radius)"');
    expect(report.requiresMha).toContain("sidebar.floating");
    expect(report.approximate).toContain("palette.primary@dark");
    expect(report.references).toContain("advanced.css.--my-radius");
  });
});
