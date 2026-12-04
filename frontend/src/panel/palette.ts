import type { Mode, Values } from "../registry";

function rgb(color: string): [number, number, number] | undefined {
  const hex = /^#([\da-f]{6}|[\da-f]{3})$/i.exec(color)?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? [...hex].map((char) => char.repeat(2)).join("") : hex;
  return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16)) as [number, number, number];
}

function hex(color: number[]): string {
  return "#" + color.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("");
}

export function generatePalette(seed: string, mode: Mode): Values | undefined {
  const color = rgb(seed);
  if (!color) return undefined;
  const dark = mode === "dark";
  const surface = rgb(dark ? "#101619" : "#ffffff")!;
  const ink = rgb(dark ? "#ffffff" : "#12191d")!;
  const blend = (target: number[], amount: number) => hex(color.map((channel, index) => channel * amount + target[index]! * (1 - amount)));
  const accent = [color[2], color[0], color[1]];
  return {
    "palette.primary": seed, "palette.accent": hex(accent),
    "palette.text": blend(ink, 0.04), "palette.secondaryText": blend(ink, dark ? 0.28 : 0.34),
    "palette.disabledText": blend(rgb(dark ? "#8a9196" : "#6f777b")!, 0.15),
    "palette.background": blend(surface, dark ? 0.07 : 0.05), "palette.secondaryBackground": blend(surface, 0.13),
    "palette.card": blend(surface, dark ? 0.16 : 0.025), "palette.border": blend(surface, dark ? 0.37 : 0.18),
    "palette.active": seed, "palette.inactive": blend(rgb(dark ? "#8a9196" : "#6f777b")!, 0.2),
    "palette.success": dark ? "#71d59d" : "#177245", "palette.warning": dark ? "#ffc36a" : "#935400",
    "palette.error": dark ? "#ff8e8f" : "#ab2b35", "palette.info": dark ? "#84cfff" : "#1b68a2",
  };
}
