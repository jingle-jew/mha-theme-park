import {describe,expect,it} from "vitest";
import {settingVisible} from "../src/panel/visibility";
import {Draft} from "../src/draft";
import type {Values,Entries} from "../src/registry";
const visible=(key:string,values:Values={},native:Record<string,string>={})=>settingVisible(key,{values,native});
describe("contextual settings",()=>{
  it("shows only the selected background type and keeps dim independent",()=>{
    for(const kind of ["solid","gradient","image"]){
      for(const prefix of ["background","screensaver"]){
        const v={[prefix+".kind"]:kind};
        expect(visible(prefix+".color",v)).toBe(kind==="solid"||prefix==="background"&&kind==="gradient");
        expect(visible(prefix+".end",v)).toBe(prefix==="background"&&kind==="gradient");
        expect(visible(prefix+".image",v)).toBe(kind==="image");
        expect(visible(prefix+".blur",v)).toBe(prefix==="screensaver"||kind!=="solid");
        expect(visible(prefix+".dim",v)).toBe(true);
      }
    }
    expect(visible("background.image",{},{"background.kind":"Image"})).toBe(false);
    expect(visible("background.blur",{},{"background.kind":"Image"})).toBe(true);
    expect(visible("screensaver.image")).toBe(false);
    expect(visible("background.angle",{"background.kind":"gradient"})).toBe(true);
  });
  it("respects clock, artistic background, format and weather dependencies",()=>{
    const v={"screensaver.kind":"image","screensaver.clockStyle":"horizon"};
    expect(visible("screensaver.kind",v)).toBe(false);
    expect(visible("screensaver.backgroundMode",v)).toBe(true);
    expect(visible("screensaver.image",v)).toBe(false);
    expect(visible("screensaver.image",{...v,"screensaver.clockArt":false})).toBe(true);
    expect(visible("screensaver.image",{...v,"screensaver.clock":false})).toBe(true);
    expect(visible("screensaver.clockStyle",{"screensaver.clock":false})).toBe(false);
    expect(visible("screensaver.clockFormat",{"screensaver.clockStyle":"dial"})).toBe(false);
    expect(visible("screensaver.clockWeatherEntity")).toBe(false);
    expect(visible("screensaver.clockWeatherEntity",{"screensaver.clockWeather":true})).toBe(true);
    expect(visible("screensaver.clockWeatherEntity",{"screensaver.clockWeather":true,"screensaver.clock":false})).toBe(false);
    expect(visible("screensaver.blur",{"screensaver.backgroundMode":"solid"})).toBe(true);
    expect(visible("screensaver.blur",{"screensaver.backgroundMode":"original"})).toBe(true);
    for(const mode of ["original","solid","gradient","image"]){
      for(const key of ["backgroundTransparency","blur","dim"])
        expect(visible("screensaver."+key,{"screensaver.backgroundMode":mode})).toBe(true);
    }
    expect(visible("screensaver.color",{"screensaver.backgroundMode":"gradient","screensaver.gradientSource":"mha"})).toBe(false);
    expect(visible("screensaver.end",{"screensaver.backgroundMode":"gradient","screensaver.gradientSource":"custom"})).toBe(true);
    expect(visible("screensaver.clockColor",{"screensaver.clockColorSource":"mha"})).toBe(false);
    expect(visible("screensaver.clockColor",{"screensaver.clockColorSource":"custom"})).toBe(true);
  });
  it("handles frame, sidebar, header, tabs and card dependencies",()=>{
    expect(visible("frame.margin")).toBe(false);
    expect(visible("frame.margin",{"frame.enabled":true})).toBe(true);
    expect(visible("sidebar.radius",{"sidebar.notificationsFloating":true})).toBe(true);
    expect(visible("sidebar.radius")).toBe(false);
    expect(visible("sidebar.floatingBorder",{"sidebar.floating":true,"sidebar.floatingBorderWidth":"0px"})).toBe(false);
    expect(visible("sidebar.shadow",{"sidebar.floating":true})).toBe(false);
    expect(visible("sidebar.border",{"sidebar.dividers":false})).toBe(false);
    expect(visible("header.color",{"header.sameAsPage":true})).toBe(false);
    expect(visible("header.color",{},{"header.sameAsPage":"Oui"})).toBe(false);
    expect(visible("header.color",{"header.sameAsPage":false},{"header.sameAsPage":"Oui"})).toBe(true);
    expect(visible("header.border",{"header.divider":false})).toBe(false);
    expect(visible("header.border",{},{"header.divider":"Non"})).toBe(true);
    expect(visible("tabs.content",{"tabs.style":"hidden"})).toBe(false);
    expect(visible("title.visible",{"tabs.style":"hidden"})).toBe(true);
    expect(visible("cards.border",{"cards.borderWidth":"0px"})).toBe(false);
    expect(visible("cards.border",{},{"cards.borderWidth":"0px"})).toBe(false);
    expect(visible("cards.border",{},{"cards.borderWidth":"Variable"})).toBe(true);
  });
  it("keeps native overrides that are meaningful and hides inapplicable style controls",()=>{
    expect(visible("charts.barMethod")).toBe(true);
    expect(visible("charts.barMethod",{"charts.barInterval":"none"})).toBe(false);
    expect(visible("charts.barMethod",{"charts.style":"native","charts.barInterval":"auto"})).toBe(true);
    expect(visible("charts.smooth",{"charts.style":"vertical-bars"})).toBe(false);
    expect(visible("charts.barSpacing",{"charts.style":"horizontal-bars"})).toBe(true);
    expect(visible("charts.barSpacing")).toBe(false);
    expect(visible("gauges.ticks",{"gauges.style":"graduated"})).toBe(true);
    for(const style of ["native","horizontal-slider","vertical-slider"]){
      expect(visible("gauges.ticks",{"gauges.style":style})).toBe(false);
      for(const key of ["gauges.thickness","gauges.color","gauges.minMax","gauges.thresholdColors"])
        expect(visible(key,{"gauges.style":style})).toBe(true);
    }
    expect(visible("animations.duration",{"animations.sidebarItems":false,"animations.settingsItems":false,"animations.newActivity":false})).toBe(false);
    expect(visible("animations.duration",{"animations.sidebarItems":false})).toBe(true);
  });
  it("never deletes dormant child preferences during mode switches",()=>{
    const entries:Entries={"background.kind":{value:"image",apply:"dashboards"},"background.image":{value:"/local/photo.jpg",apply:"dashboards"}};
    const draft=new Draft({owner:"device",dashboard:"",revision:1,entries});
    draft.edit("background.kind",{value:"solid",apply:"dashboards"});
    expect(visible("background.image",{"background.kind":"solid"})).toBe(false);
    expect(draft.document.entries["background.image"]).toEqual(entries["background.image"]);
    draft.edit("background.kind",{value:"image",apply:"dashboards"});
    expect(draft.document.entries).toEqual(entries);
  });
});
