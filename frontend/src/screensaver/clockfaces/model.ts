import type { Values } from "../../registry";

export const clockfaces = [
  ["classic","Classic"],["air","Air"],["outline","Outline"],["editorial","Editorial"],
  ["stack","Stack"],["monolith","Monolith"],["split","Split"],["aurora","Aurora"],
  ["dial","Dial"],["dot","Dot"],["flip","Flip"],["orbit","Orbit"],
  ["eclipse","Eclipse"],["horizon","Horizon"],["liquid-glass","Liquid Glass"],
] as const;
export type Clockface = typeof clockfaces[number][0];

export function faceOf(values:Values):Clockface {
  const value=values["screensaver.clockStyle"];
  return clockfaces.find(([id])=>id===value)?.[0]??"classic";
}
export function artistic(values:Values):boolean {
  return backgroundMode(values)==="original";
}
export type BackgroundMode="original"|"solid"|"gradient"|"image";
export function backgroundMode(values:Values):BackgroundMode {
  const custom=(value:unknown):value is Exclude<BackgroundMode,"original">=>value==="solid"||value==="gradient"||value==="image";
  const chosen=values["screensaver.backgroundMode"];
  if(custom(chosen))return chosen;
  const legacy=values["screensaver.kind"];
  const fallback=custom(legacy)?legacy:"solid";
  if(values["screensaver.clock"]===false)return fallback;
  if(chosen==="original")return "original";
  return legacyArt(values)?"original":fallback;
}
function legacyArt(values:Values):boolean {
  return typeof values["screensaver.clockArt"]==="boolean"?values["screensaver.clockArt"]===true:
    !["classic","air","outline"].includes(faceOf(values));
}
export function gradientSource(values:Values):"mha"|"custom" {
  const chosen=values["screensaver.gradientSource"];
  if(chosen==="mha"||chosen==="custom")return chosen;
  return typeof values["screensaver.color"]==="string"&&typeof values["screensaver.end"]==="string"?"custom":"mha";
}
export function clockColorSource(values:Values):"original"|"mha"|"custom" {
  const chosen=values["screensaver.clockColorSource"];
  if(chosen==="original"||chosen==="mha"||chosen==="custom")return chosen;
  const preset=values["screensaver.clockPalette"];
  return (typeof preset==="string"&&preset!=="auto")||typeof values["screensaver.clockColor"]==="string"||typeof values["screensaver.clockAccent"]==="string"?"custom":"original";
}
export function saverDim(values:Values):number {
  return typeof values["screensaver.dim"]==="number"?values["screensaver.dim"]:
    values["screensaver.backgroundMode"]!==undefined||artistic(values)?0:78;
}
