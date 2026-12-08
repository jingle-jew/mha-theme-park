import {describe,expect,it} from "vitest";
import type {Hass} from "../src/ha";
import {definitions,validValue,sanitizeEntries} from "../src/registry";
import {artistic,clockBackground,clockfaces,clockPalette,clockTime,clockWeather,faceOf,renderClockface} from "../src/screensaver/clockfaces";
import {resolveDevice,type PreferenceDocument} from "../src/preferences";

const now=new Date(2026,11,8,9,41);
const weatherValues={"screensaver.clockWeather":true,"screensaver.clockWeatherEntity":"weather.home"};
const hass=(state:string,temperature:unknown,unit:unknown):Pick<Hass,"language"|"states">=>({language:"fr-CA",states:{"weather.home":{entity_id:"weather.home",state,attributes:{temperature,temperature_unit:unit}}}});
describe("screensaver clockfaces",()=>{
  it("registers all fifteen distinct renderers and valid artistic backgrounds",()=>{
    expect(clockfaces).toHaveLength(15);
    expect(new Set(clockfaces.map(([id])=>id)).size).toBe(15);
    expect(definitions["screensaver.clockStyle"]!.choices).toEqual(clockfaces.map(([id])=>id));
    for(const [id] of clockfaces){
      const values={"screensaver.clockStyle":id};
      expect(faceOf(values)).toBe(id);
      expect(clockBackground(values)).toBeTruthy();
      expect(renderClockface(values,now)).toBeDefined();
    }
  });
  it("retains the old clock and background by default, enables art only for new artistic choices",()=>{
    expect(faceOf({})).toBe("classic");
    expect(artistic({})).toBe(false);
    expect(artistic({"screensaver.clockStyle":"horizon"})).toBe(true);
    expect(artistic({"screensaver.clockStyle":"horizon","screensaver.clockArt":false})).toBe(false);
    const doc:PreferenceDocument={owner:"device",dashboard:"",revision:1,entries:{"module.screensaver.suspended":{value:false,apply:"frontend"}}};
    expect(resolveDevice(doc,undefined,"dark")["screensaver.dim"]).toBe(78);
    doc.entries["screensaver.clockStyle"]={value:"dot",apply:"frontend"};
    expect(resolveDevice(doc,undefined,"dark")["screensaver.dim"]).toBe(0);
    doc.entries["screensaver.dim"]={value:25,apply:"frontend"};
    expect(resolveDevice(doc,undefined,"dark")["screensaver.dim"]).toBe(25);
  });
  it("preserves explicit colors, transparency and typed weather entity IDs",()=>{
    expect(clockPalette({"screensaver.clockStyle":"dot","screensaver.clockColor":"transparent"})[1]).toBe("transparent");
    const def=definitions["screensaver.clockWeatherEntity"]!;
    expect(validValue(def,"weather.home")).toBe(true);
    expect(validValue(def,"sensor.temperature")).toBe(false);
    expect(validValue(def,"weather.home\n")).toBe(false);
    const entries={"screensaver.clockWeatherEntity":{value:"weather.home",apply:"frontend"},"screensaver.clockOpacity":{value:0,apply:"frontend"}};
    expect(sanitizeEntries(entries,true,false)).toEqual(entries);
    expect(sanitizeEntries(entries,false,false)).toEqual({});
  });
  it("formats local time in both hour cycles",()=>{
    expect(clockTime(now,{"screensaver.clockFormat":"24"},"fr-CA")).toMatchObject({hour:"09",minute:"41",period:""});
    const evening=new Date(2026,11,8,21,41);
    expect(clockTime(evening,{"screensaver.clockFormat":"12"},"en-US")).toMatchObject({hour:"09",minute:"41",period:"PM"});
    expect(clockTime(new Date(2026,11,8,0,1),{"screensaver.clockFormat":"24"},"en-US").hour).toBe("00");
  });
  it("uses native conditions, current temperature and unit, hides missing weather",()=>{
    expect(clockWeather(weatherValues,hass("snowy",-8.1,"°C"))).toEqual({condition:"snowy",temperature:"-8 °C"});
    expect(clockWeather(weatherValues,hass("sunny",72,"°F"))?.temperature).toBe("72 °F");
    expect(clockWeather(weatherValues,hass("clear-night",0,"°C"))?.condition).toBe("clear-night");
    expect(clockWeather(weatherValues,hass("unavailable",0,"°C"))).toBeUndefined();
    expect(clockWeather(weatherValues,hass("sunny",NaN,"°C"))).toBeUndefined();
    expect(clockWeather(weatherValues,hass("sunny",0,undefined))).toBeUndefined();
    expect(clockWeather({...weatherValues,"screensaver.clockWeather":false},hass("sunny",0,"°C"))).toBeUndefined();
  });
});
