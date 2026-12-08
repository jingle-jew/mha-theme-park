import {describe,it,expect} from "vitest";
import {surfaceShadow,cardShadow,sidebarSurfaceShadow} from "../src/adapters/shadows";
import {headerAppearance} from "../src/adapters/header";
import {definitions,validValue} from "../src/registry";
import {resolve,type PreferenceDocument} from "../src/preferences";
describe("surface shadows",()=>{
  it("preserves native defaults and legacy identifiers",()=>{
    expect(surfaceShadow(undefined,"#ddd")).toBeUndefined();
    expect(surfaceShadow("none","#ddd")).toBe("none");
    expect(surfaceShadow("soft","#ddd")).toContain("0 3px 8px -3px");
    expect(surfaceShadow("lifted","#ddd")).toContain("0 7px 18px -5px");
  });
  it("uses tinted light and dark relief with the correct direction and alpha",()=>{
    const out=surfaceShadow("neumorphism-out","#eae7f4",100)!;
    expect(out).toContain("#eae7f4 74%,black");
    expect(out).toContain("#eae7f4 64%,white");
    expect(out).not.toContain("inset");
    const inner=surfaceShadow("neumorphism-in","#252538",50)!;
    expect(inner).toContain("inset 4px 4px");
    expect(inner).toContain("inset -4px -4px");
    expect(inner).toContain("38%,transparent");
    expect(inner).toContain("44%,transparent");
    expect(surfaceShadow("neumorphism-out","#eae7f4",0)).toContain("0%,transparent");
  });
  it("validates the new presets in every surface registry and shares the generator",()=>{
    for(const key of ["cards.shadow","sidebar.shadow","sidebar.floatingShadow","header.shadow"])
      for(const preset of ["none","soft","lifted","neumorphism-in","neumorphism-out"])
        expect(validValue(definitions[key]!,preset)).toBe(true);
    expect(cardShadow({"cards.shadow":"neumorphism-out","cards.color":"#abc"})).toBe(surfaceShadow("neumorphism-out","#abc"));
    expect(sidebarSurfaceShadow({"sidebar.floatingShadow":"neumorphism-in","sidebar.color":"#abc"},true)).toBe(surfaceShadow("neumorphism-in","#abc"));
    expect(headerAppearance({"header.shadow":"neumorphism-out","header.color":"#abc"},false,false).shadow).toBe(surfaceShadow("neumorphism-out","#abc"));
  });
  it("suspends and restores shadow overrides without discarding preferences",()=>{
    const d:PreferenceDocument={owner:"personal",dashboard:"",revision:1,entries:{"cards.shadow":{value:"neumorphism-in",apply:"frontend"},"module.cards.suspended":{value:true,apply:"frontend"}}};
    expect(cardShadow(resolve([d],undefined,"light"))).toBeUndefined();
    d.entries["module.cards.suspended"]={value:false,apply:"frontend"};
    expect(cardShadow(resolve([d],undefined,"dark"))).toContain("inset");
  });
});
