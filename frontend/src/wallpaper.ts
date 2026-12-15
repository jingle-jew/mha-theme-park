import type { Values } from "./registry";

export function framing(values: Values) {
  const fit = values["background.fit"] === "contain" ? "contain" : "cover";
  const zoom = Number(values["background.zoom"] ?? 100) / 100;
  const x = Number(values["background.positionX"] ?? 50);
  const y = Number(values["background.positionY"] ?? 50);
  const position = `${x}% ${y}%`;
  return {fit, zoom, x, y, position};
}

// CSS percentage positioning distributes the difference between the box and
// the scaled image. Negative space means cropping, positive space means gutters.
export function dragPosition(start:number, delta:number, space:number) {
  if (Math.abs(space) < 1) return start;
  return Math.max(0, Math.min(100, Math.round(start + 100 * delta / space)));
}
