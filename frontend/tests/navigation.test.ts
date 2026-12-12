import { setLanguage } from "../src/i18n";
import { describe,it,expect } from "vitest";
import { groups,pageFromPath,pagePath,pageLink,plainNavigation,tools,pageModules,ownsPage,pageInfo } from "../src/panel/navigation";
import { availableModuleIds } from "../src/modules/registry";
import { gaugesAvailable } from "../src/modules/availability";
describe("native navigation",()=>{
  it("includes every visible page and tool exactly once",()=>{
    const pages=groups.flatMap(group=>group.pages);
    expect([...pages].sort()).toEqual([...availableModuleIds.filter(id=>id!=="tabs"),...Object.keys(tools)].sort());
    expect(new Set(pages).size).toBe(pages.length);
    for(const id of pages) expect(pageFromPath(pagePath(id))).toBe(id);
  });
  it("handles deep links, aliases and unknown routes",()=>{
    expect(pageFromPath("/mha-theme-park/tabs")).toBe("header");
    expect(pagePath("tabs")).toBe(pagePath("header"));
    setLanguage("en");expect(pageInfo("header").label).toBe("Header and tabs");
    setLanguage("fr-CA");expect(pageInfo("header").label).toBe("En-tête et onglets");setLanguage("en");
    expect(pageModules("header")).toEqual(["header","tabs"]);
    expect(ownsPage("header","title.visible")).toBe(true);
    expect(ownsPage("header","header.divider")).toBe(true);
    expect(ownsPage("header","cards.blur")).toBe(false);
    expect(pageFromPath("/mha-theme-park/charts/")).toBe("charts");
    expect(pageFromPath("/mha-theme-park/gauges")).toBe(gaugesAvailable?"gauges":"home");
    expect(pageFromPath("/mha-theme-park/scope")).toBe("home");
    expect(pageFromPath("/mha-theme-park/portee")).toBe("home");
    expect(pageFromPath("/mha-theme-park/diagnostics")).toBe("diagnostic");
    for(const path of ["/mha-theme-park","/mha-theme-park/unknown","/mha-theme-park/cards/unknown","/config/cards"]) expect(pageFromPath(path)).toBe("home");
    expect(pageLink("charts","?mha_safe=1")).toBe("/mha-theme-park/charts?mha_safe=1");
  });
  it("preserves modified and non-primary link actions",()=>{
    const event={button:0,defaultPrevented:false} as MouseEvent;
    expect(plainNavigation(event)).toBe(true);
    for(const change of [{button:1},{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{defaultPrevented:true}]) expect(plainNavigation({...event,...change})).toBe(false);
  });
});
