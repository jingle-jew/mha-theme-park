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
  expect(c("battery")).toBe("battery");expect(c("humidity")).toBe("humidity");expect(c("volume_storage","L")).toBe("liquid");
  for(const dc of ["volume","water","gas","volume_flow_rate"])expect(c(dc,"L")).toBe("generic");
  expect(c("volume_storage","L","total_increasing")).toBe("generic");
  expect(classify({entity:"sensor.fuel_level",attributes:{unit_of_measurement:"%"}})).toBe("generic");
  expect(classify({attribute:"some_attribute",attributes:{device_class:"temperature"}})).toBe("generic");
  expect(classify({entity:"sensor.fuel_level"},{"gauges.exceptions":{"sensor.fuel_level":"liquid"}})).toBe("liquid");
 });
 it("resolves each family independently, preserving legacy styles until an explicit choice",()=>{
  for(const f of families){expect(definitions[familyKey(f)]?.choices).toEqual(catalog[f]);expect(styleFor(f,{})).toBe("native");expect(styleFor(f,{"gauges.style":"vertical-slider"})).toBe("vertical-slider");}
  expect(styleFor("temperature",{"gauges.style":"graduated","gauges.style.temperature":"thermometer"})).toBe("thermometer");
  expect(styleFor("liquid",{"gauges.style":"graduated","gauges.style.temperature":"thermometer"})).toBe("graduated");
  expect(styleFor("temperature",{"gauges.style":"graduated","gauges.style.temperature":"native"})).toBe("native");
 });
 it("validates exceptions and preserves preferences through suspension",()=>{
  const d=definitions["gauges.exceptions"]!;
  expect(validValue(d,{"sensor.fuel":"liquid","number.water":"generic"})).toBe(true);
  for(const bad of [{"sensor.foo":"bogus"},{"not-an-entity":"liquid"},{"sensor.foo":3},["liquid"]])expect(validValue(d,bad)).toBe(false);
  const entries=sanitizeEntries({"gauges.exceptions":{value:{"sensor.fuel":"liquid"},apply:"frontend"},"gauges.style.liquid":{value:"immersion",apply:"frontend"}},true,false);
  const doc={owner:"device" as const,dashboard:"",revision:1,entries};
  expect(resolveDevice(doc,"home","light")).toEqual(gaugesAvailable?{"gauges.style.liquid":"immersion","gauges.exceptions":{"sensor.fuel":"liquid"}}:{});
  expect(resolveDevice({...doc,entries:{...entries,"module.gauges.suspended":{value:true,apply:"frontend"}}},"home","light")).toEqual({});
  // Preset registry supports new enum and typed exception map.
  expect(parsePreset(JSON.stringify(makePreset("Gauge styles",entries,["gauges"]))).modules.gauges?.preferences).toEqual(gaugesAvailable?entries:undefined);
 });
 it("uses exact native range and threshold semantics",()=>{
  const m=model("thermometer","temperature",-10,-20,40,"−10 °C","°C",{},[{level:-20,stroke:"blue"},{level:30,stroke:"red"}]);
  expect(m.fraction).toBeCloseTo(1/6);expect(m.text).toBe("−10 °C");expect(m.color).toBe("blue");
  expect(model("tank","liquid",150,0,100,"150 L","L",{"gauges.color":"#123456","gauges.thresholdColors":false},[{level:80,stroke:"red"}]).color).toBe("#123456");
  expect(demoModel("thermometer","temperature",50,{})).toMatchObject({value:20,min:0,max:40,fraction:.5});
 });
});
