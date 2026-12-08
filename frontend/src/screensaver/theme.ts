import type {Mode,Values} from "../registry";
import {generatePalette} from "../panel/palette";
import {displayColor} from "../panel/color";

/** Resolve effective MHA palette (or native HA theme) without saving overrides. */
export function saverTheme(values:Values,mode:Mode,nativeMode:Mode=mode):Values {
  const tokens:Record<string,string>={
    "palette.primary":"--primary-color","palette.accent":"--accent-color",
    "palette.background":"--primary-background-color","palette.text":"--primary-text-color",
    "palette.secondaryBackground":"--secondary-background-color",
  };
  const root=typeof document!=="undefined"?getComputedStyle(document.documentElement):undefined;
  const native=(key:string)=>root?displayColor(root.getPropertyValue(tokens[key]!).trim()):undefined;
  const raw=values["palette.primary"];
  const seed=typeof raw==="string"&&/^#[a-f0-9]{3}([a-f0-9]{3})?$/i.test(raw)?raw:native("palette.primary")??"#597aa7";
  const generated=generatePalette(seed,mode)??generatePalette("#597aa7",mode)!;
  const result={...values};
  for(const key of Object.keys(tokens)){
    const value=values[key];
    result[key]=typeof value==="string"?value:(mode===nativeMode?native(key):undefined)??generated[key]!;
  }
  return result;
}
export function mhaColors(values:Values):{surface:string;secondary:string;primary:string;accent:string;ink:string} {
  const pick=(key:string,fallback:string)=>typeof values[key]==="string"?String(values[key]):fallback;
  return {surface:pick("palette.background","#18212c"),secondary:pick("palette.secondaryBackground","#263747"),
    primary:pick("palette.primary","#9bb7ea"),accent:pick("palette.accent","#b8a7ee"),ink:pick("palette.text","#f3f6fb")};
}
export function automaticGradient(values:Values):string {
  const {surface,primary,accent}=mhaColors(values);
  return "linear-gradient(135deg, color-mix(in oklch, "+primary+" 32%, "+surface+"), color-mix(in oklch, "+accent+" 18%, "+surface+"), "+surface+")";
}
export function translucentColor(color:unknown):boolean {
  if(typeof color!=="string"||color==="transparent")return true;
  if(/^#[\da-f]{4}$/i.test(color))return color.slice(-1).toLowerCase()!=="f";
  if(/^#[\da-f]{8}$/i.test(color))return color.slice(-2).toLowerCase()!=="ff";
  return false;
}
