import {afterEach,describe,expect,it} from "vitest";
import en from "../src/i18n/locales/en.json";
import fr from "../src/i18n/locales/fr.json";
import {normalizeLanguage,setLanguage,getLanguage,onLanguageChange,t,settingLabel,text,translateError,type TranslationKey} from "../src/i18n";
import {definitions} from "../src/registry";
import {modules} from "../src/modules/registry";
afterEach(()=>setLanguage("en"));
describe("Theme Park i18n",()=>{
  it("covers every setting and keeps both catalogs synchronized",()=>{
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    for(const key of Object.keys(en) as TranslationKey[]){
      expect(en[key].trim()).not.toBe("");
      expect(fr[key].trim()).not.toBe("");
      const placeholders=(s:string)=>[...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();
      expect(placeholders(en[key])).toEqual(placeholders(fr[key]));
    }
    for(const [key,definition] of Object.entries(definitions)){
      expect(Object.hasOwn(en,"setting."+key)).toBe(true);
      expect(fr[("setting."+key) as TranslationKey]).toBe(definition.label);
    }
  });
  it("normalizes HA profile locales with English fallback",()=>{
    for(const language of ["fr","fr-CA","fr-FR","FR_ca"])expect(normalizeLanguage(language)).toBe("fr");
    for(const language of ["en","en-GB","de-DE","es","frank",undefined])expect(normalizeLanguage(language)).toBe("en");
  });
  it("notifies changes without modifying registry and supports placeholders",()=>{
    let changes=0;const off=onLanguageChange(()=>changes++);
    setLanguage("fr-CA");expect(getLanguage()).toBe("fr");
    expect(settingLabel("charts.grid","")).toBe("Quadrillage");
    expect(text(modules.charts.label)).toBe("Graphiques");
    expect(t("ui.customized_count",{count:3})).toBe("3 réglage(s) personnalisé(s)");
    setLanguage("fr-FR");expect(changes).toBe(1);
    setLanguage("en");expect(changes).toBe(2);
    expect(settingLabel("charts.grid","")).toBe("Grid");
    expect(t("ui.customized_count",{count:3})).toBe("3 customized setting(s)");
    expect(definitions["charts.grid"]!.label).toBe("Quadrillage");
    expect(translateError("Préférence invalide : charts.grid")).toBe("Invalid preference: charts.grid");
    expect(text("custom entity name")).toBe("custom entity name");
    off();setLanguage("fr");expect(changes).toBe(2);
  });
});
