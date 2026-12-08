import {definitions} from "../src/registry";
import {describe,it,expect} from "vitest";
import {parseHexColor,formatHexColor,paletteSwatches} from "../src/panel/native/color-editor";
describe("color channels",()=>{
  it("expands shorthand without dropping alpha",()=>{
    expect(parseHexColor("#AbC")).toEqual({rgb:[170,187,204],alpha:255});
    expect(parseHexColor("#1234")).toEqual({rgb:[17,34,51],alpha:68});
  });
  it("preserves every possible alpha byte",()=>{
    for(let alpha=0;alpha<256;alpha++)expect(parseHexColor(formatHexColor([18,52,86],alpha))).toEqual({rgb:[18,52,86],alpha});
  });
  it("rejects unsupported syntax and distinguishes transparent",()=>{
    expect(parseHexColor("transparent")).toEqual({rgb:[0,0,0],alpha:0});
    for(const value of ["","abc","var(--color)","#12","#abcdef0","rgb(1,2,3)"])expect(parseHexColor(value)).toBeUndefined();
  });
});

describe("active palette swatches",()=>{
  it("uses active role tokens, deduplicates colors, keeps labels and ignores missing or transparent colors",()=>{
    const tokens:Record<string,string>={"primary-color":"#123456","accent-color":"#12345680","card-background-color":"#fff","primary-text-color":"#000","divider-color":"transparent"};
    const colors=paletteSwatches(definitions,token=>tokens[token]??"",raw=>raw||undefined);
    expect(colors.find(c=>c.roles.includes("palette.primary"))).toEqual({color:"#123456",rgb:[18,52,86],label:"Couleur primaire · Couleur d’accent",roles:["palette.primary","palette.accent"]});
    expect(colors.find(c=>c.roles.includes("palette.card"))?.color).toBe("#ffffff");
    expect(colors.some(c=>c.roles.includes("palette.border"))).toBe(false);
    expect(colors).toHaveLength(3);
  });
});
