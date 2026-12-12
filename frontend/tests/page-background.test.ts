import {describe,it,expect} from "vitest";
import {sanitizeEntries,type Entry} from "../src/registry";
import {resolve,type PreferenceDocument} from "../src/preferences";
import {pageBackground} from "../src/adapters/page-background";
const entry=(value:Entry["value"]):Entry=>({value,apply:"dashboards"});
const doc=(owner:PreferenceDocument["owner"],dashboard:string,entries:PreferenceDocument["entries"]):PreferenceDocument=>({owner,dashboard,entries,revision:0});
describe("interface-wide backgrounds",()=>{
 it("extends legacy global backgrounds while keeping dashboard overrides local and reset differential",()=>{
  const global={"background.kind":entry("solid"),"background.color":entry("#123456"),"background.dim":entry(0)};
  const local={"background.color":entry("transparent")};
  expect(sanitizeEntries(global,false,false)["background.dim"]).toEqual({value:0,apply:"frontend"});
  expect(sanitizeEntries(local,false,true)).toEqual(local);
  const docs=[doc("shared","",global),doc("personal","lab-alt",local)];
  expect(resolve(docs,undefined,"light")["background.color"]).toBe("#123456");
  expect(resolve(docs,"lab-alt","light")["background.color"]).toBe("transparent");
  expect(resolve([docs[0]!,doc("personal","lab-alt",{})],"lab-alt","light")["background.color"]).toBe("#123456");
  const suspended=doc("personal","",{"module.background.suspended":entry(true)});
  expect(resolve([...docs,suspended],undefined,"light")).toEqual({});
  const resumed=doc("personal","lab-alt",{"module.background.suspended":entry(false),...local});
  expect(resolve([docs[0]!,suspended,resumed],"lab-alt","light")["background.color"]).toBe("transparent");
  expect(resolve([doc("personal","lab-alt",local)],undefined,"light")).toEqual({});
 });
 it("shares the wallpaper and filters without inventing choices",()=>{
  expect(pageBackground({})).toEqual({paint:undefined,blur:undefined,dim:undefined});
  expect(pageBackground({"background.kind":"solid","background.color":"transparent","background.dim":0,"background.blur":"0px"})).toEqual({paint:"transparent",dim:0,blur:"0px"});
  expect(pageBackground({"background.kind":"gradient","background.color":"#112233","background.end":"#445566","background.angle":0}).paint).toBe("linear-gradient(0deg, #112233, #445566)");
 });
});
