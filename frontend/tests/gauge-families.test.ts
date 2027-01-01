import {describe,it,expect} from "vitest";
import {classify,styleFor,families,catalog,familyKey} from "../src/adapters/gauges/classification";
import {model,demoModel} from "../src/adapters/gauges/model";
import {definitions,validValue,sanitizeEntries} from "../src/registry";
import {resolveDevice} from "../src/preferences";
import {makePreset,parsePreset} from "../src/modules/transfer";
import {gaugesAvailable} from "../src/modules/availability";
describe("contextual gauges",()=>{
 it("uses device class and safe unit fallback, never guesses a reservoir from consumption or name",()=>{
  const c=(device_class:string,unit_of_measurement="%",state_class="measurement")=>classify({attributes:{device_class,unit_of_measurement,state_class}});
  expect(c("temperature","°C")).toBe("temperature");expect(classify({attributes:{unit_of_measurement:"°F"}})).toBe("temperature");
  expect(c("battery")).toBe("battery");expect(c("humidity")).toBe("generic");expect(c("volume_storage","L")).toBe("generic");
  for(const dc of ["volume","water","gas","volume_flow_rate"])expect(c(dc,"L")).toBe("generic");
  expect(c("volume_storage","L","total_increasing")).toBe("generic");
  expect(classify({entity:"sensor.fuel_level",attributes:{unit_of_measurement:"%"}})).toBe("generic");
  expect(classify({attribute:"some_attribute",attributes:{device_class:"temperature"}})).toBe("generic");
  expect(classify({entity:"sensor.fuel_level"},{"gauges.exceptions":{"sensor.fuel_level":"battery"}})).toBe("battery");
 });
 it("resolves each family independently, preserving legacy styles until an explicit choice",()=>{
  for(const f of families){expect(definitions[familyKey(f)]?.choices).toEqual(catalog[f]);expect(styleFor(f,{})).toBe("native");expect(styleFor(f,{"gauges.style":"vertical-slider"})).toBe("native");}
  expect(styleFor("temperature",{"gauges.style":"graduated","gauges.style.temperature":"thermometer"})).toBe("thermometer");
  expect(styleFor("generic",{"gauges.style":"graduated","gauges.style.temperature":"thermometer"})).toBe("graduated");
  expect(styleFor("temperature",{"gauges.style":"graduated","gauges.style.temperature":"native"})).toBe("native");
 });
 it("automatically pairs instruments with measurements and respects explicit family overrides",()=>{
  for(const mode of ["auto-circular","auto-horizontal"]){
   const values={"gauges.style":mode};
   expect(validValue(definitions["gauges.style"]!,mode)).toBe(true);
   expect(styleFor("battery",values)).toBe("battery");
   expect(styleFor("temperature",values)).toBe("thermometer");
   expect(styleFor("generic",values)).toBe(mode==="auto-circular"?"graduated":"linear");
   expect(styleFor("battery",{...values,"gauges.style.battery":"native"})).toBe("native");
  }
 });
 it("discards retired styles without losing other preset or browser settings",()=>{
  for(const slider of ["horizontal-slider","vertical-slider"]){
   const entry=(value:string|boolean)=>({value,apply:"frontend" as const});
   const keep={"gauges.ticks":entry(false),"gauges.style.generic":entry("linear")};
   const preferences={...keep,"gauges.style":entry(slider),"gauges.style.temperature":entry("capsule"),
    "gauges.style.liquid":entry("immersion"),"gauges.style.battery":entry("ring"),"gauges.style.humidity":entry("ring")};
   expect(sanitizeEntries(preferences,true,false)).toEqual(keep);
   const preset={format:"mha-theme-park-preset",schemaVersion:1,name:"Old",modules:{gauges:{preferences}}};
   expect(parsePreset(JSON.stringify(preset)).modules.gauges?.preferences).toEqual(gaugesAvailable?keep:undefined);
   const retiredOnly={...preset,modules:{gauges:{preferences:{"gauges.style":entry(slider)}}}};
   expect(parsePreset(JSON.stringify(retiredOnly)).modules.gauges).toBeUndefined();
   preferences["gauges.style"]=entry("unknown");
   expect(()=>parsePreset(JSON.stringify(preset))).toThrow("Invalid preference");
  }
 });
 it("keeps only native and the four instruments, including for imports",()=>{
  expect([...new Set(Object.values(catalog).flat())].sort()).toEqual(["battery","graduated","linear","native","thermometer"]);
  for(const liquid of ["tank","droplet"]){
   const entry=(value:string|boolean)=>({value,apply:"frontend" as const});
   const keep={"gauges.style":entry("auto-horizontal")};
   const preferences={...keep,"gauges.style.temperature":entry("digital"),"gauges.style.liquid":entry(liquid),
    "gauges.style.humidity":entry("droplet"),"gauges.animateLiquid":entry(true)};
   expect(sanitizeEntries(preferences,true,false)).toEqual(keep);
   const preset={format:"mha-theme-park-preset",schemaVersion:1,name:"Old",modules:{gauges:{preferences}}};
   expect(parsePreset(JSON.stringify(preset)).modules.gauges?.preferences).toEqual(gaugesAvailable?keep:undefined);
  }
 });
 it("merges former families into generic without overriding the selected generic scale",()=>{
  expect(families).toEqual(["battery","temperature","generic"]);
  const entry=(value:unknown)=>({value,apply:"frontend"});
  const preferences={"gauges.style.liquid":entry("native"),"gauges.style.humidity":entry("graduated"),
   "gauges.style.generic":entry("linear"),"gauges.exceptions":entry({"sensor.a":"humidity","sensor.b":"liquid","sensor.c":"temperature"})};
  const expected={"gauges.style.generic":entry("linear"),"gauges.exceptions":entry({"sensor.a":"generic","sensor.b":"generic","sensor.c":"temperature"})};
  expect(sanitizeEntries(preferences,true,false)).toEqual(expected);
  const preset={format:"mha-theme-park-preset",schemaVersion:1,name:"Old",modules:{gauges:{preferences}}};
  expect(parsePreset(JSON.stringify(preset)).modules.gauges?.preferences).toEqual(gaugesAvailable?expected:undefined);
  for(const old of ["humidity","liquid"])expect(validValue(definitions["gauges.exceptions"]!,{"sensor.a":old})).toBe(false);
 });
 it("validates exceptions and preserves preferences through suspension",()=>{
  const d=definitions["gauges.exceptions"]!;
  expect(validValue(d,{"sensor.fuel":"battery","number.water":"generic"})).toBe(true);
  for(const bad of [{"sensor.foo":"bogus"},{"not-an-entity":"liquid"},{"sensor.foo":3},["liquid"]])expect(validValue(d,bad)).toBe(false);
  const entries=sanitizeEntries({"gauges.exceptions":{value:{"sensor.fuel":"battery"},apply:"frontend"},"gauges.style.generic":{value:"graduated",apply:"frontend"}},true,false);
  const doc={owner:"device" as const,dashboard:"",revision:1,entries};
  expect(resolveDevice(doc,"home","light")).toEqual(gaugesAvailable?{"gauges.style.generic":"graduated","gauges.exceptions":{"sensor.fuel":"battery"}}:{});
  expect(resolveDevice({...doc,entries:{...entries,"module.gauges.suspended":{value:true,apply:"frontend"}}},"home","light")).toEqual({});
  // Preset registry supports new enum and typed exception map.
  expect(parsePreset(JSON.stringify(makePreset("Gauge styles",entries,["gauges"]))).modules.gauges?.preferences).toEqual(gaugesAvailable?entries:undefined);
 });
 it("uses exact native range and threshold semantics",()=>{
  const m=model("thermometer","temperature",-10,-20,40,"−10 °C","°C",{},[{level:-20,stroke:"blue"},{level:30,stroke:"red"}]);
  expect(m.fraction).toBeCloseTo(1/6);expect(m.text).toBe("−10 °C");expect(m.color).toBe("blue");
  expect(model("graduated","generic",150,0,100,"150 L","L",{"gauges.color":"#123456","gauges.thresholdColors":false},[{level:80,stroke:"red"}]).color).toBe("#123456");
  expect(demoModel("thermometer","temperature",50,{})).toMatchObject({value:20,min:0,max:40,fraction:.5});
 });
});
