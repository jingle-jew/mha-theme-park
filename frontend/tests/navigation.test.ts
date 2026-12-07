import { describe,it,expect } from "vitest";
import { groups,pageFromPath,pagePath,pageLink,plainNavigation,tools } from "../src/panel/navigation";
import { moduleIds } from "../src/modules/registry";
describe("native navigation",()=>{
  it("includes every module and tool exactly once",()=>{
    const pages=groups.flatMap(group=>group.pages);
    expect([...pages].sort()).toEqual([...moduleIds,...Object.keys(tools)].sort());
    expect(new Set(pages).size).toBe(pages.length);
    for(const id of pages) expect(pageFromPath(pagePath(id))).toBe(id);
  });
  it("handles deep links, aliases and unknown routes",()=>{
    expect(pageFromPath("/mha-theme-park/charts/")).toBe("charts");
    expect(pageFromPath("/mha-theme-park/scope")).toBe("portee");
    expect(pageFromPath("/mha-theme-park/portee")).toBe("portee");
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
