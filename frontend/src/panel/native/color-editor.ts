import { settingLabel } from "../../i18n";
import type { Definition } from "../../registry";
import { displayColor } from "../color";
import type { Rgb } from "./controls";

export interface ColorChannels { rgb: Rgb; alpha: number }
export function parseHexColor(value: string): ColorChannels | undefined {
  if (value === "transparent") return { rgb:[0,0,0], alpha:0 };
  let digits = value.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (!digits) return;
  if (digits.length <= 4) digits = [...digits].map(c=>c+c).join("");
  const rgb = [0,2,4].map(i=>parseInt(digits!.slice(i,i+2),16)) as Rgb;
  return {rgb,alpha:digits.length===8?parseInt(digits.slice(6),16):255};
}
export function formatHexColor(rgb: Rgb, alpha: number): string {
  const byte = (n:number)=>Math.round(Math.min(255,Math.max(0,n))).toString(16).padStart(2,"0");
  return "#"+rgb.map(byte).join("")+(alpha===255?"":byte(alpha));
}

// HSL conversion preserves the saturation of an existing RGB color.
export type Hsl = [number, number, number];
export function rgbToHsl(rgb: Rgb): Hsl {
  const [r,g,b]=rgb.map(c=>c/255) as Rgb;
  const max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min, l=(max+min)/2;
  if(!d)return [0,0,l];
  const h=max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  return [h*60,d/(1-Math.abs(2*l-1)),l];
}
export function hslToRgb([h,s,l]: Hsl): Rgb {
  const a=s*Math.min(l,1-l);
  return [0,8,4].map(n=>{
    const k=(n+h/30)%12;
    return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));
  }) as Rgb;
}
export const alphaToTransparency=(alpha:number)=>Math.round(100-alpha*100/255);
export const transparencyToAlpha=(value:number)=>Math.round(255*(1-Math.max(0,Math.min(100,value))/100));

/** Palette roles come from the active computed CSS tokens, not preset data.
 * Collapse equal RGB values while retaining all their accessible role names.
 * Swatches intentionally select RGB only; the editor owns transparency. */
export interface PaletteSwatch { color:string; rgb:Rgb; label:string; roles:string[] }
export function paletteSwatches(definitions:Readonly<Record<string,Definition>>,read:(token:string)=>string, normalize:(value:string)=>string|undefined=displayColor):PaletteSwatch[]{
  const result=new Map<string,PaletteSwatch>();
  for(const [key,def] of Object.entries(definitions)){
    if(!key.startsWith("palette.")||def.type!=="color"||!def.token)continue;
    const raw=read(def.token).trim() || (key==="palette.card"?read("card-background-color").trim():"");
    const parsed=parseHexColor(normalize(raw)??"");
    if(!parsed||parsed.alpha===0)continue;
    const color=formatHexColor(parsed.rgb,255),existing=result.get(color);
    if(existing){existing.label+=" · "+settingLabel(key,def.label);existing.roles.push(key);}
    else result.set(color,{color,rgb:parsed.rgb,label:settingLabel(key,def.label),roles:[key]});
  }
  return [...result.values()];
}
