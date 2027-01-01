import { describe, expect, it } from "vitest";
import { calendarPalette } from "../src/calendar-colors";
import { seedColor } from "../src/oklch";
import { palettes } from "../src/panel/palette";

// Measure the actual sRGB swatches after gamut mapping in perceptual OKLab.
function distance(a:string,b:string) {
  const x=seedColor(a)!, y=seedColor(b)!;
  return Math.hypot(x.lightness-y.lightness,
    x.chroma*Math.cos(x.hue)-y.chroma*Math.cos(y.hue),
    x.chroma*Math.sin(x.hue)-y.chroma*Math.sin(y.hue));
}

describe("calendar colors",()=>{
  for(const preset of palettes)for(const mode of ["light","dark"] as const){
    it(`separates ${preset.name} calendars in ${mode} mode`,()=>{
      const colors=calendarPalette(preset[mode]);
      expect(colors[0]).toBe(preset[mode]["palette.primary"]);
      expect(colors).toHaveLength(12);
      const distances=colors.flatMap((color,i)=>colors.slice(i+1).map(other=>distance(color,other)));
      expect(Math.min(...distances)).toBeGreaterThan(.07);
      const extended=calendarPalette(preset[mode],32);
      expect(extended.slice(0,12)).toEqual(colors);
      expect(new Set(extended).size).toBe(32);
    });
  }
  it("leaves native calendars alone without a palette",()=>{
    expect(calendarPalette({})).toEqual([]);
    expect(calendarPalette({"palette.calendars":{"calendar.one":"#123456"}})).toEqual([]);
  });
});
