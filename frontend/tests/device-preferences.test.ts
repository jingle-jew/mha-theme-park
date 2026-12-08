import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {deviceScope,legacyDeviceKey,initializeDevice,migrateLegacy,readDevice,resolveDevice,resolveDeviceRaw,saveDevice,type PreferenceDocument,type Snapshot} from "../src/preferences";
import {makePreset,planImport} from "../src/modules/transfer";
import type {Entries,Entry} from "../src/registry";
const entry=(value:Entry["value"],apply:Entry["apply"]="frontend"):Entry=>({value,apply});
const doc=(owner:PreferenceDocument["owner"],dashboard:string,entries:Entries):PreferenceDocument=>({owner,dashboard,entries,revision:1});
const legacy:Snapshot={schema:1,enabled:true,controlRevision:1,documents:[
  doc("shared","",{"palette.primary@dark":entry("#111111"),"palette.primary":entry("#222222"),"icons.sidebar":entry({history:"mdi:history"}),"cards.opacity":entry(40,"dashboards")}),
  doc("personal","",{"palette.primary":entry("#333333"),"module.cards.suspended":entry(true)}),
  doc("personal","lab-main",{"palette.primary@light":entry("#444444","dashboards"),"cards.blur":entry("4px","dashboards")}),
  doc("personal","lab-other",{"cards.blur":entry("20px","dashboards")})]};
let storage:Map<string,string>;
beforeEach(()=>{storage=new Map();vi.stubGlobal("localStorage",{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,v:string)=>storage.set(key,v)});vi.stubGlobal("navigator",{});});
afterEach(()=>vi.unstubAllGlobals());
describe("device-only preferences",()=>{
  it("flattens only the selected dashboard, preserving modes, explicit false, zero and local priority",()=>{
    const local=doc("device","",{"cards.opacity":entry(0),"module.cards.suspended":entry(false),"icons.sidebar":entry({lovelace:"mdi:home"})});
    const entries=migrateLegacy([...legacy.documents,local],"lab-main");
    expect(entries["palette.primary@dark"]).toBeUndefined();
    expect(entries["cards.blur"]).toEqual(entry("4px"));
    const merged=doc("device","",entries);
    expect(resolveDevice(merged,"other","light")).toMatchObject({"palette.primary":"#444444","cards.opacity":0,"cards.blur":"4px","icons.sidebar":{history:"mdi:history",lovelace:"mdi:home"}});
    expect(resolveDevice(merged,undefined,"dark")["palette.primary"]).toBe("#333333");
    expect(entries["module.cards.suspended"]).toEqual(entry(false));
    expect(entries["module.gauges.suspended"]).toBeUndefined();
  });
  it("migrates exactly once, preserves original storage and keeps reset empty",async()=>{
    const old=JSON.stringify({revision:3,entries:{"screensaver.delay":entry(30),"cards.opacity":entry(0)}});
    storage.set(legacyDeviceKey("a"),old);
    const first=await initializeDevice("a",legacy,"lab-main");
    expect(first.entries["screensaver.delay"]).toEqual(entry(30));
    expect(storage.get(legacyDeviceKey("a"))).toBe(old);
    const clean=await saveDevice("a",{...first,entries:{}});
    expect((await initializeDevice("a",legacy,"lab-main"))).toEqual(clean);
    expect(resolveDeviceRaw(clean,"lab-main","light")["module.cards.suspended"]).toBe(true);
    expect(readDevice("b")).toBeUndefined();
    expect((await initializeDevice("b",{...legacy,documents:[]},"lab-main")).entries).toEqual({});
  });
  it("local revisions reject stale writes, master switch is local and intrinsic dashboard-only entries stay scoped",async()=>{
    const first=await initializeDevice("a",{...legacy,documents:[]});
    const next=await saveDevice("a",{...first,entries:{"charts.smooth":entry(true,"dashboards"),"tabs.style":entry("pills","dashboards")}},false);
    expect(next.enabled).toBe(false);
    expect(next.entries["charts.smooth"]?.apply).toBe("frontend");
    expect(resolveDevice(next,undefined,"light")).toEqual({"charts.smooth":true});
    expect(resolveDevice(next,"lab-main","light")["tabs.style"]).toBe("pills");
    await expect(saveDevice("a",first)).rejects.toMatchObject({code:"conflict"});
    await expect(saveDevice("a",{...next,owner:"personal"})).rejects.toThrow();
  });
  it("imports historical presets into the only local destination",()=>{
    const p=makePreset("legacy",{"charts.smooth":entry(false,"dashboards"),"screensaver.delay":entry(45)},["charts","screensaver"]);
    expect(planImport(p,["charts","screensaver"],{},deviceScope,false).map(c=>c.after)).toEqual([entry(false),entry(45)]);
  });
});
