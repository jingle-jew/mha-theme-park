import {describe,expect,it} from "vitest";
import type {Hass} from "../src/ha";
import {definitions,validValue,sanitizeEntries} from "../src/registry";
import {artistic,clockBackground,clockfaces,clockPalette,clockTime,clockWeather,faceOf,renderClockface,saverBackground} from "../src/screensaver/clockfaces";
import {backgroundMode,clockColorSource,gradientSource} from "../src/screensaver/clockfaces/model";
import {saverTheme} from "../src/screensaver/theme";
import {backgroundLayers,clockMotionEnabled,handTravel,surfaceOverscan} from "../src/screensaver/clockfaces/animations";
import {resolveDevice,type PreferenceDocument} from "../src/preferences";

const now=new Date(2026,11,8,9,41);
const weatherValues={"screensaver.clockWeather":true,"screensaver.clockWeatherEntity":"weather.home"};
const hass=(state:string,temperature:unknown,unit:unknown):Pick<Hass,"language"|"states">=>({language:"fr-CA",states:{"weather.home":{entity_id:"weather.home",state,attributes:{temperature,temperature_unit:unit}}}});
describe("screensaver clockfaces",()=>{
  it("overscans every moving layer even on extreme screen aspect ratios",()=>{
    for(const face of ["horizon","aurora","liquid-glass"]){
      for(const [w,h] of [[1920,1080],[390,844],[2560,400],[320,1920],[100,100]] as const){
        const [x,y]=surfaceOverscan(face,w,h);
        const a=w/2+x,b=h/2+y;
        const maxX=face==="horizon"?.06:.09,maxY=face==="horizon"?.03:.06;
        const angle=face==="horizon"?0:8*Math.PI/180;
        // Conservative bound: inverse rotation of any corner, including
        // translation measured against the oversized layer itself.
        expect(a).toBeGreaterThanOrEqual(w/2+2*a*maxX+Math.sin(angle)*(h/2+2*b*maxY));
        expect(b).toBeGreaterThanOrEqual(h/2+2*b*maxY+Math.sin(angle)*(w/2+2*a*maxX));
      }
    }
  });
  it("uses a readable warm foreground for original Horizon without changing custom ink",()=>{
    const values={"screensaver.clockStyle":"horizon","screensaver.backgroundMode":"original"};
    expect(clockPalette(values)[1]).toBe("#fff2df");
    expect(clockPalette({...values,"screensaver.clockColorSource":"custom","screensaver.clockColor":"#123456"})[1]).toBe("#123456");
    expect(clockBackground(values)).toContain("#754753");
  });
  it("separates artistic layers without splitting nested colors",()=>{
    for(const face of ["aurora","horizon","liquid-glass"]){
      const paint=clockBackground({"screensaver.clockStyle":face});
      const layers=backgroundLayers(paint);
      expect(layers).toHaveLength(face==="horizon"?5:3);
      expect(layers.at(-1)).toBe(clockPalette({"screensaver.clockStyle":face})[0]);
      expect(layers.slice(0,-1).every(layer=>layer.startsWith("radial-gradient(")&&layer.endsWith(")"))).toBe(true);
    }
  });
  it("enables motion by default and respects the local setting and reduced motion",()=>{
    const values={"screensaver.clock":true};
    expect(clockMotionEnabled(values,false)).toBe(true);
    expect(clockMotionEnabled(values,true)).toBe(false);
    expect(clockMotionEnabled({...values,"screensaver.clockAnimated":false},false)).toBe(false);
    expect(clockMotionEnabled({"screensaver.clock":false},false)).toBe(false);
    expect(validValue(definitions["screensaver.clockAnimated"]!,false)).toBe(true);
  });
  it("starts analog hands at noon and crosses midnight without reversing",()=>{
    expect(handTravel(undefined,270)).toEqual([0,270]);
    expect(handTravel(354,0)).toEqual([354,360]);
    expect(handTravel(359,1)).toEqual([359,361]);
    expect(handTravel(90,96)).toEqual([90,96]);
  });
  it("keeps legacy preferences and separates explicit background and color sources",()=>{
    const legacy={"screensaver.clockStyle":"horizon","screensaver.clockArt":false,"screensaver.kind":"image","screensaver.clockColor":"#123456","screensaver.color":"#123456","screensaver.end":"#abcdef"};
    expect(backgroundMode(legacy)).toBe("image");
    expect(gradientSource(legacy)).toBe("custom");
    expect(clockColorSource(legacy)).toBe("custom");
    expect(backgroundMode({...legacy,"screensaver.backgroundMode":"original"})).toBe("original");
    expect(backgroundMode({...legacy,"screensaver.backgroundMode":"original","screensaver.clock":false})).toBe("image");
    expect(clockPalette({...legacy,"screensaver.clockColorSource":"original"})[1]).not.toBe("#123456");
    expect(clockPalette({...legacy,"screensaver.clockColorSource":"custom"})[1]).toBe("#123456");
  });
  it("uses MHA palette for automatic gradients and respects mode and custom overrides",()=>{
    const values={"screensaver.backgroundMode":"gradient","screensaver.gradientSource":"mha","screensaver.clockColorSource":"mha","palette.primary":"#7867a9"};
    const light=saverTheme(values,"light"),dark=saverTheme(values,"dark");
    expect(saverBackground(light).background).toContain("#7867a9");
    expect(saverBackground(light).background).not.toBe(saverBackground(dark).background);
    expect(clockPalette(light)[1]).toBe("#7867a9");
    expect(saverBackground({...light,"screensaver.gradientSource":"custom","screensaver.color":"#123456","screensaver.end":"#abcdef"}).background).toBe("linear-gradient(135deg, #123456, #abcdef)");
  });
  it("blurs the backdrop only for translucent custom backgrounds",()=>{
    const v={"screensaver.backgroundMode":"solid","screensaver.blur":"16px"};
    expect(saverBackground({...v,"screensaver.color":"#12345680"})).toMatchObject({blur:16,backdropBlur:16,dim:0});
    expect(saverBackground({...v,"screensaver.color":"#123456"})).toMatchObject({blur:16,backdropBlur:0});
    expect(saverBackground({...v,"screensaver.backgroundMode":"gradient","screensaver.gradientSource":"custom","screensaver.color":"#12345680","screensaver.end":"#abcdef"})).toMatchObject({blur:16,backdropBlur:16});
    expect(saverBackground({...v,"screensaver.backgroundMode":"image","screensaver.image":"/local/photo.jpg"})).toMatchObject({blur:16,backdropBlur:0});
    expect(saverBackground({...v,"screensaver.backgroundMode":"original"})).toMatchObject({blur:16,backdropBlur:0});
  });
  it("applies one global transparency across all background types without modifying colors or clock opacity",()=>{
    const values={"screensaver.blur":"16px","screensaver.color":"#12345680","screensaver.end":"#abcdef","screensaver.image":"/local/photo.jpg","screensaver.clockOpacity":85};
    for(const mode of ["original","solid","gradient","image"]){
      const v={...values,"screensaver.backgroundMode":mode};
      const original=saverBackground(v);
      expect(original.opacity).toBe(1);
      for(const transparency of [25,50,100]){
        const faded=saverBackground({...v,"screensaver.backgroundTransparency":transparency});
        expect(faded).toMatchObject({opacity:1-transparency/100,backdropBlur:16,blur:16,background:original.background,dim:original.dim});
      }
      expect(v["screensaver.color"]).toBe("#12345680");
      expect(v["screensaver.clockOpacity"]).toBe(85);
    }
  });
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
