import type { Mode, Values } from "../registry";

type Triplet = [number, number, number];

function linear(encoded: number): number {
  return encoded <= .04045 ? encoded / 12.92 : ((encoded + .055) / 1.055) ** 2.4;
}

function srgb(channel: number): number {
  return channel <= .0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - .055;
}

function seedColor(seed: string): { chroma: number; hue: number } | undefined {
  const digits = /^#([\da-f]{6}|[\da-f]{3})$/i.exec(seed)?.[1];
  if (!digits) return;
  const full = digits.length === 3 ? [...digits].map((char) => char.repeat(2)).join("") : digits;
  const [r, g, b] = [0, 2, 4].map((index) => linear(parseInt(full.slice(index, index + 2), 16) / 255)) as Triplet;
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const bLab = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { chroma: Math.hypot(a, bLab), hue: Math.atan2(bLab, a) };
}

function fromOklch(lightness: number, chroma: number, hue: number): Triplet {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + .3963377774 * a + .2158037573 * b) ** 3;
  const m = (lightness - .1055613458 * a - .0638541728 * b) ** 3;
  const s = (lightness - .0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.707614701 * s,
  ];
}

function hex(lightness: number, chroma: number, hue: number): string {
  let rgb = fromOklch(lightness, chroma, hue);
  if (rgb.some((channel) => channel < 0 || channel > 1)) {
    // Reduce chroma before encoding to preserve hue and lightness at the sRGB boundary.
    let low = 0;
    let high = chroma;
    for (let step = 0; step < 13; step++) {
      const mid = (low + high) / 2;
      if (fromOklch(lightness, mid, hue).every((channel) => channel >= 0 && channel <= 1)) low = mid;
      else high = mid;
    }
    rgb = fromOklch(lightness, low, hue);
  }
  return "#" + rgb.map((channel) => Math.round(255 * srgb(channel)).toString(16).padStart(2, "0")).join("");
}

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
  { name: "Forêt", seed: "#6d8e7a" },
  { name: "Océan", seed: "#597aa7" },
  { name: "Argile", seed: "#ac674f" },
  { name: "Lavande", seed: "#7567a9" },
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
