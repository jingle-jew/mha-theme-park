import {describe,it,expect} from "vitest";
import {sectionCards,cardKeys,visibleSections} from "../src/panel/sections";
import {moduleIds,moduleKeys} from "../src/modules/registry";
import type {Values} from "../src/registry";
const special=new Set(["charts.style","gauges.style","gauges.exceptions","screensaver.clockStyle","screensaver.kind","screensaver.clockArt"]);
describe("settings presentation",()=>{
 it("covers every ordinary preference exactly once without crossing module ownership",()=>{
  for(const id of moduleIds){
   if(id==="advanced")continue;
   const actual=(sectionCards[id]??[]).flatMap(cardKeys);
   const expected=moduleKeys(id).filter(k=>!k.startsWith("module.")&&!k.startsWith("gauges.style.")&&!special.has(k));
   expect(actual.sort(),id).toEqual(expected.sort());
  }
 });
 it("keeps shared floating surface options available for either sidebar or notifications",()=>{
  const spec=sectionCards.sidebar![0]!;
  const keys=(values:Values)=>visibleSections(spec,{values}).flatMap(s=>s.rows.map(r=>r.key));
  for(const values of [{"sidebar.floating":true},{"sidebar.notificationsFloating":true}] as Values[]){
   expect(keys(values)).toContain("sidebar.radius");
   expect(keys({...values,"sidebar.floatingBorderWidth":"0px"})).not.toContain("sidebar.floatingBorder");
  }
  expect(keys({"sidebar.floating":false,"sidebar.notificationsFloating":false})).not.toContain("sidebar.radius");
  expect(keys({"sidebar.dividers":false})).not.toContain("sidebar.border");
 });
});
