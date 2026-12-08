import {describe,it,expect} from "vitest";
import {migrateScreensaverEntries,definitions} from "../src/registry";
import {resolve,resolveRaw,type PreferenceDocument} from "../src/preferences";
import {styleFlags} from "../src/adapters/styles";
const legacy=(value:unknown)=>({value,apply:"dashboards"});
describe("standalone screen saver migration",()=>{
  it("preserves the active saver and local configuration without wall presentation",()=>{
    const e=migrateScreensaverEntries({"wall.enabled":legacy(true),"wall.saver":legacy(true),"wall.saverDelay":legacy(25),"wall.saverClock":legacy(true),"wall.saverDim":legacy(30),"wall.saverKind":legacy("image"),"wall.saverImage":legacy("/local/bg.jpg"),"wall.wakeSensor":legacy("binary_sensor.motion"),"wall.full":legacy(true),"wall.mode":legacy("dark"),"wall.dashboards":legacy(["home"]),"palette.primary":legacy("#123456")});
    expect(e["module.screensaver.suspended"]?.value).toBe(false);
    expect(e["screensaver.delay"]?.value).toBe(25);
    expect(e["screensaver.image"]?.value).toBe("/local/bg.jpg");
    expect(e["screensaver.wakeSensor"]).toBeUndefined();
    expect(definitions["screensaver.wakeSensor"]).toBeUndefined();
    expect(e["screensaver.dashboards"]).toBeUndefined();
    expect(e["palette.primary"]?.value).toBe("#123456");
    expect(Object.keys(e).some(key=>key.startsWith("wall.")||key.startsWith("module.wall."))).toBe(false);
    expect(Object.keys(definitions).some(key=>key.startsWith("wall."))).toBe(false);
  });
  it("does not enable a dormant saver or overwrite a modern state",()=>{
    for(const wall of [{"wall.enabled":legacy(false)},{"wall.saver":legacy(false)},{"module.wall.suspended":legacy(true)}]){
      const e=migrateScreensaverEntries({"wall.enabled":legacy(true),"wall.saver":legacy(true),"wall.saverDelay":legacy(20),...wall});
      expect(e["module.screensaver.suspended"]?.value).toBe(true);
    }
    expect(migrateScreensaverEntries({"wall.enabled":legacy(true),"wall.full":legacy(true)})).toEqual({});
    const modern={"module.screensaver.suspended":{value:true,apply:"frontend"}};
    expect(migrateScreensaverEntries({...modern,"wall.enabled":legacy(true),"wall.saver":legacy(true)})).toEqual(modern);
  });
  it("discards removed sensor settings while preserving modern local preferences",()=>{
    const modern={"module.screensaver.suspended":{value:false,apply:"frontend"},"screensaver.delay":{value:60,apply:"frontend"},"screensaver.blur":{value:"16px",apply:"frontend"}};
    expect(migrateScreensaverEntries({...modern,"screensaver.wakeSensor":legacy("binary_sensor.motion")})).toEqual(modern);
    expect(migrateScreensaverEntries({"wall.wakeSensor":legacy("binary_sensor.motion")})).toEqual({});
  });
  it("defaults to suspended and applies no other visual effects on activation",()=>{
    expect(resolveRaw([],undefined,"light")["module.screensaver.suspended"]).toBe(true);
    const d:PreferenceDocument={owner:"device",dashboard:"",revision:1,entries:{"module.screensaver.suspended":{value:false,apply:"frontend"}}};
    const values=resolve([d],"home","light");
    expect(values["screensaver.delay"]).toBe(120);
    expect(resolve([d],undefined,"light")["screensaver.delay"]).toBe(120);
    expect(Object.values(styleFlags(values)).some(Boolean)).toBe(false);
    expect(resolve([{...d,owner:"personal"}],"home","light")).toEqual({});
  });
});
