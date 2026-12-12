import {describe,it,expect} from "vitest";
import {generatePalette,palettes,parsePaletteLibrary,readPaletteLibrary,writePaletteLibrary,samePalette,nextPaletteId,paletteLibraryKey,type SavedPalette} from "../src/panel/palette";
import {text} from "../src/i18n";
const preset:SavedPalette={id:"saved-1",name:"My palette",seed:"#af478a",light:generatePalette("#af478a","light")!,dark:generatePalette("#af478a","dark")!};
describe("saved palette library",()=>{
  it("keeps the four built-in palettes in their original color order with localized names",()=>{
    expect(palettes.map(p=>p.seed)).toEqual(["#6d8e7a","#597aa7","#ac674f","#7567a9"]);
    expect(palettes.map(p=>text(p.name,"fr"))).toEqual(["Forêt","Océan","Argile","Lavande"]);
    expect(palettes.map(p=>text(p.name,"en"))).toEqual(["Forest","Ocean","Clay","Lavender"]);
  });
  it("persists exact light and dark colors per local user, independently of overrides",()=>{
    const map=new Map<string,string>();
    const storage={getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);}};
    writePaletteLibrary("alice",[preset],storage);
    expect(readPaletteLibrary("alice",storage)).toEqual([preset]);
    expect(readPaletteLibrary("bob",storage)).toEqual([]);
    expect(map.has(paletteLibraryKey("alice"))).toBe(true);
    writePaletteLibrary("alice",[{...preset,name:"Renamed"}],storage);
    expect(readPaletteLibrary("alice",storage)[0]?.name).toBe("Renamed");
    writePaletteLibrary("alice",[],storage);
    expect(readPaletteLibrary("alice",storage)).toEqual([]);
    expect(palettes).toHaveLength(4);
  });
  it("validates data before writing, rejects duplicate ids and incomplete palettes",()=>{
    const encode=(items:unknown[])=>JSON.stringify({version:1,palettes:items});
    expect(parsePaletteLibrary(null)).toEqual([]);
    expect(()=>parsePaletteLibrary(encode([preset,preset]))).toThrow();
    expect(()=>parsePaletteLibrary(encode([{...preset,light:{}}]))).toThrow();
    expect(()=>parsePaletteLibrary(encode([{...preset,seed:"url(evil)"}]))).toThrow();
    expect(()=>parsePaletteLibrary(encode([{...preset,name:"  "}]))).toThrow();
    expect(()=>parsePaletteLibrary("invalid")).toThrow();
    const storage={setItem:()=>{throw Error("quota");}};
    expect(()=>writePaletteLibrary("alice",[preset],storage)).toThrow("quota");
  });
  it("detects duplicate color pairs without depending on the palette name",()=>{
    expect(samePalette(preset,{...preset})).toBe(true);
    expect(samePalette(preset,palettes[0]!)).toBe(false);
    expect(nextPaletteId([preset])).not.toBe(preset.id);
  });
});
