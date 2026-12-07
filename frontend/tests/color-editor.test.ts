import {describe,it,expect} from "vitest";
import {parseHexColor,formatHexColor} from "../src/panel/native/color-editor";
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
