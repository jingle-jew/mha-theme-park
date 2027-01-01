import { hex, seedColor } from "../oklch";
import type { Mode, Values } from "../registry";

export function generatePalette(seed: string, mode: Mode): Values | undefined {
  const color = seedColor(seed);
  if (!color) return;
  const dark = mode === "dark";
  const { chroma, hue } = color;
  const tint = (lightness: number, chromaLimit: number) => hex(lightness, Math.min(chroma * .3, chromaLimit), hue);
  const primary = hex(dark ? .77 : .465, Math.min(chroma * 1.25, .16), hue);
  return {
    "palette.primary": primary,
    "palette.onPrimary": tint(dark ? .20 : .985, .007),
    "palette.accent": hex(dark ? .79 : .47, Math.min(chroma * 1.12, .14), hue + Math.PI / 8),
    "palette.text": tint(dark ? .94 : .235, .019),
    "palette.secondaryText": tint(dark ? .77 : .45, .023),
    "palette.disabledText": tint(dark ? .63 : .57, .017),
    "palette.background": tint(dark ? .205 : .960, dark ? .02 : .014),
    "palette.secondaryBackground": tint(dark ? .246 : .928, .024),
    "palette.card": tint(dark ? .275 : .991, dark ? .024 : .006),
    "palette.border": tint(dark ? .372 : .887, .022),
    "palette.active": primary,
    "palette.inactive": tint(dark ? .635 : .55, .032),
    "palette.success": dark ? "#87d7ab" : "#256746",
    "palette.warning": dark ? "#f3c07b" : "#8a530f",
    "palette.error": dark ? "#ff9d9d" : "#a13b43",
    "palette.info": dark ? "#96c7f2" : "#285d8a",
  };
}

export const palettes = [
  { name: "Forest", seed: "#6d8e7a" },
  { name: "Ocean", seed: "#597aa7" },
  { name: "Clay", seed: "#ac674f" },
  { name: "Lavender", seed: "#7567a9" },
].map((preset) => ({
  ...preset,
  light: generatePalette(preset.seed, "light")!,
  dark: generatePalette(preset.seed, "dark")!,
}));

// Save the generated colors themselves so future changes to the generator
// never alter an existing user palette. Keep this library separate from active overrides.
export interface SavedPalette { id:string; name:string; seed:string; light:Values; dark:Values }
export const paletteLibraryKey=(user:string)=>"mha-theme-park:palettes:v1:"+user;
const roles=Object.keys(palettes[0]!.light);
const hexColor=(value:unknown):value is string=>typeof value==="string"&&/^#[0-9a-f]{6}$/i.test(value);
function validColors(value:unknown):value is Values {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const colors=value as Record<string,unknown>;
  return Object.keys(colors).length===roles.length&&roles.every(key=>hexColor(colors[key]));
}
export function parsePaletteLibrary(raw:string|null):SavedPalette[]{
  if(raw===null)return [];
  const data:unknown=JSON.parse(raw);
  if(!data||typeof data!=="object"||!("version" in data)||data.version!==1||!("palettes" in data)||!Array.isArray(data.palettes)||data.palettes.length>200)
    throw new Error("Invalid palette library");
  const ids=new Set<string>();
  return data.palettes.map((item:unknown)=>{
    if(!item||typeof item!=="object")throw new Error("Invalid saved palette");
    const p=item as Partial<SavedPalette>;
    if(typeof p.id!=="string"||!/^[-a-z0-9]{1,80}$/i.test(p.id)||ids.has(p.id)||typeof p.name!=="string"||!p.name.trim()||p.name.length>80||!hexColor(p.seed)||!validColors(p.light)||!validColors(p.dark))
      throw new Error("Invalid saved palette");
    ids.add(p.id);
    return {id:p.id,name:p.name,seed:p.seed,light:{...p.light},dark:{...p.dark}};
  });
}
export function readPaletteLibrary(user:string,storage:Pick<Storage,"getItem">=localStorage):SavedPalette[]{
  return parsePaletteLibrary(storage.getItem(paletteLibraryKey(user)));
}
export function writePaletteLibrary(user:string,presets:SavedPalette[],storage:Pick<Storage,"setItem">=localStorage):void{
  const raw=JSON.stringify({version:1,palettes:presets});
  parsePaletteLibrary(raw);
  storage.setItem(paletteLibraryKey(user),raw);
}
export function samePalette(a:Pick<SavedPalette,"light"|"dark">,b:Pick<SavedPalette,"light"|"dark">):boolean{
  return roles.every(key=>a.light[key]===b.light[key]&&a.dark[key]===b.dark[key]);
}
export function nextPaletteId(presets:SavedPalette[]):string{
  let id:string;
  do{id=globalThis.crypto?.randomUUID?.()??("palette-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));}while(presets.some(p=>p.id===id));
  return id;
}
