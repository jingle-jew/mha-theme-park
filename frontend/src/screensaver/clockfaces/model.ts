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
  return typeof values["screensaver.clockArt"]==="boolean"?values["screensaver.clockArt"]===true:
    !["classic","air","outline"].includes(faceOf(values));
}
