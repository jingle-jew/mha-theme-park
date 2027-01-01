import type { Values } from "../../registry";
export const families=["battery","temperature","generic"] as const;
export type Family=typeof families[number];
export const catalog={
 temperature:["native","thermometer"],
 battery:["native","battery"],
 generic:["native","graduated","linear"],
} as const;
export type GaugeStyle=typeof catalog[Family][number];
export const familyKey=(family:Family)=>"gauges.style."+family;
export interface Measurement {entity?:string;attribute?:string;attributes?:Record<string,unknown>}
export function classify(m:Measurement,values:Values={}):Family{
 const map=values["gauges.exceptions"];
 const manual=m.entity&&map&&typeof map==="object"&&!Array.isArray(map)?(map[m.entity+(m.attribute?"."+m.attribute:"")]??map[m.entity]):undefined;
 if(families.includes(manual as Family))return manual as Family;
 if(m.attribute)return "generic";
 const a=m.attributes??{},dc=a.device_class,unit=a.unit_of_measurement;
 if(dc==="temperature"||(!dc&&["°C","°F","K"].includes(String(unit))))return "temperature";
 if(dc==="battery")return "battery";
 return "generic";
}
export function styleFor(family:Family,values:Values):GaugeStyle{
 const value=values[familyKey(family)];
 if((catalog[family] as readonly string[]).includes(String(value)))return value as GaugeStyle;
 // Legacy styles remain valid for all families until explicitly selected.
 const legacy=values["gauges.style"];
 if(legacy==="auto-circular"||legacy==="auto-horizontal"){
  if(family==="temperature")return "thermometer";
  if(family==="battery")return "battery";
  return legacy==="auto-horizontal"?"linear":"graduated";
 }
 return ["native","graduated"].includes(String(legacy))?legacy as GaugeStyle:"native";
}
