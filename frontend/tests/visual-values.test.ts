import {describe,it,expect} from "vitest";
import {definitions,validValue} from "../src/registry";
import {visualRange} from "../src/panel/visual-values";
import {rgbToHsl,hslToRgb,alphaToTransparency,transparencyToAlpha} from "../src/panel/native/color-editor";
describe("visual numeric controls",()=>{
  it("uses five percent increments for blur and opacity only",()=>{
    for(const [key,def] of Object.entries(definitions)){
      if((def.type!=="length"&&def.type!=="number")||def.min===undefined||def.max===undefined)continue;
      const percent=(def.type==="length"&&/blur$/i.test(key))||/opacity$/i.test(key)||key==="charts.fill"||key==="screensaver.backgroundTransparency";
      expect(visualRange(key,def,def.min).step,key).toBe(percent||["screensaver.clockSize","screensaver.backgroundTransparency","screensaver.dim"].includes(key)?5:key==="charts.lineWidth"?.5:1);
      if(percent){
        const range=visualRange(key,def,def.min);
        for(let value=0;value<=100;value+=5){
          const stored=range.store(value);
          expect(validValue(def,stored),key).toBe(true);
          expect(visualRange(key,def,stored).value,key).toBe(value);
        }
      }
    }
  });
  it("preserves the stored units and keeps opacity direct and inverts only legacy background transparency",()=>{
    for(const [key,def] of Object.entries(definitions)){
      if(def.type!=="length"&&def.type!=="number")continue;
      const range=visualRange(key,def,def.type==="length"?def.min+"px":def.min);
      expect(validValue(def,range.store(range.min))).toBe(true);
      expect(validValue(def,range.store(range.max))).toBe(true);
      expect(Number.isInteger(parseFloat(String(range.store((range.min+range.max)/2)))*(key==="charts.lineWidth"?2:1))).toBe(true);
    }
    expect(visualRange("screensaver.backgroundTransparency",definitions["screensaver.backgroundTransparency"]!,35).value).toBe(65);
    expect(visualRange("screensaver.backgroundTransparency",definitions["screensaver.backgroundTransparency"]!,undefined).value).toBe(100);
    expect(visualRange("cards.blur",definitions["cards.blur"]!,"16px").value).toBe(50);
    expect(visualRange("cards.blur",definitions["cards.blur"]!,"0px").store(50)).toBe("16px");
    expect(visualRange("screensaver.blur",definitions["screensaver.blur"]!,"0px").store(50)).toBe("16px");
    expect(visualRange("screensaver.blur",definitions["screensaver.blur"]!,"32px").value).toBe(100);
    expect(visualRange("screensaver.backgroundTransparency",definitions["screensaver.backgroundTransparency"]!,35).store(70)).toBe(30);
    expect(visualRange("cards.opacity",definitions["cards.opacity"]!,25).value).toBe(25);
    expect(visualRange("cards.opacity",definitions["cards.opacity"]!,25).store(100)).toBe(100);
    expect(visualRange("charts.fill",definitions["charts.fill"]!,100).store(25)).toBe(25);
  });
  it("does not pretend unresolved values are inherited numbers",()=>{
    expect(visualRange("cards.blur",definitions["cards.blur"]!,"saturate(1.2) blur(4px)").known).toBe(false);
    expect(visualRange("shape.cards",definitions["shape.cards"]!,"12.75px").value).toBe(13);
    expect(visualRange("shape.cards",definitions["shape.cards"]!,"12.75px").display).toBe(12.75);
    expect(visualRange("charts.lineWidth",definitions["charts.lineWidth"]!,"1.5").value).toBe(1.5);
    expect(visualRange("charts.lineWidth",definitions["charts.lineWidth"]!,"1.5 px")).toMatchObject({value:1.5,known:true,display:1.5});
  });
  it("round trips colors including gray, black, white and dark hues",()=>{
    for(const r of [0,12,128,255])for(const g of [0,44,128,255])for(const b of [0,86,128,255])
      expect(hslToRgb(rgbToHsl([r,g,b]))).toEqual([r,g,b]);
    for(let i=0;i<=100;i++)expect(alphaToTransparency(transparencyToAlpha(i))).toBe(i);
  });
});
