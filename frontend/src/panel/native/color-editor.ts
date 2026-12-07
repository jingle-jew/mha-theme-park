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
