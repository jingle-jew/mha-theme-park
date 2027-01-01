import {describe,it,expect} from "vitest";
import {surfaceShadow,cardShadow,sidebarSurfaceShadow} from "../src/adapters/shadows";
import {headerAppearance} from "../src/adapters/header";
import {definitions,validValue,sanitizeEntries} from "../src/registry";
import {resolve,type PreferenceDocument} from "../src/preferences";
const keys = ["cards.shadow","sidebar.shadow","sidebar.floatingShadow","header.shadow"];
const presets = ["none","soft","lifted"];
describe("surface shadows",()=>{
  it("preserves native defaults and supported identifiers",()=>{
    expect(surfaceShadow(undefined)).toBeUndefined();
    expect(surfaceShadow("none")).toBe("none");
    expect(surfaceShadow("soft")).toContain("0 3px 8px -3px");
    expect(surfaceShadow("lifted")).toContain("0 7px 18px -5px");
  });
  it("drops obsolete relief presets without discarding unrelated preferences",()=>{
    for(const preset of ["neumorphism-in","neumorphism-out"]){
      expect(surfaceShadow(preset)).toBeUndefined();
      for(const key of keys){
        expect(validValue(definitions[key]!,preset)).toBe(false);
        const color={value:"#abc",apply:"frontend"};
        const entries=sanitizeEntries({[key]:{value:preset,apply:"frontend"},"cards.color":color},true,false);
        expect(entries).toEqual({"cards.color":color});
      }
    }
  });
  it("validates supported presets in every surface registry and shares the generator",()=>{
    for(const key of keys)expect(definitions[key]!.choices).toEqual(presets);
    for(const preset of presets){
      for(const key of keys)expect(validValue(definitions[key]!,preset)).toBe(true);
      expect(cardShadow({"cards.shadow":preset})).toBe(surfaceShadow(preset));
      expect(sidebarSurfaceShadow({"sidebar.floatingShadow":preset},true)).toBe(surfaceShadow(preset));
      expect(sidebarSurfaceShadow({"sidebar.shadow":preset},false)).toBe(surfaceShadow(preset));
      expect(headerAppearance({"header.shadow":preset},false,false).shadow).toBe(surfaceShadow(preset));
    }
  });
  it("suspends and restores shadow overrides without discarding preferences",()=>{
    const d:PreferenceDocument={owner:"personal",dashboard:"",revision:1,entries:{"cards.shadow":{value:"lifted",apply:"frontend"},"module.cards.suspended":{value:true,apply:"frontend"}}};
    expect(cardShadow(resolve([d],undefined,"light"))).toBeUndefined();
    d.entries["module.cards.suspended"]={value:false,apply:"frontend"};
    expect(cardShadow(resolve([d],undefined,"dark"))).toBe(surfaceShadow("lifted"));
  });
});
