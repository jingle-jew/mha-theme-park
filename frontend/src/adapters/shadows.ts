import type { Values } from "../registry";

/** Preserve existing preset identifiers. A shadow is a visual override only;
 * no preset changes the fill, border, radius, or other inherited preferences.
 * The contact layer is compact and the ambient layer fades with negative
 * spread, avoiding a uniform opaque halo around each surface. */
export function surfaceShadow(preset: unknown, surface: string, opacity: unknown = 100): string | undefined {
  const alpha = typeof opacity === "number" && Number.isFinite(opacity)
    ? Math.max(0, Math.min(100, opacity)) / 100 : 1;
  const tint = (color: string, amount: number, strength = 1) =>
    `color-mix(in srgb,color-mix(in srgb,${surface} ${100-amount}%,${color}) ${Math.round(strength*alpha*100)}%,transparent)`;
  switch (preset) {
    case "none": return "none";
    case "soft": return "0 1px 2px -1px rgb(0 0 0 / .12), 0 3px 8px -3px rgb(0 0 0 / .11)";
    case "lifted": return "0 2px 4px -1px rgb(0 0 0 / .15), 0 7px 18px -5px rgb(0 0 0 / .16)";
    case "neumorphism-out":
    case "neumorphism-in": {
      const inset = preset === "neumorphism-in" ? "inset " : "";
      // Mix the material with darker and lighter tones rather than painting
      // pure white/black edges. Attenuate the relief for translucent material.
      // Inset shadows use the same offsets; their inner edges invert the relief.
      const dark = tint("black", 26, .76);
      const light = tint("white", 36, .88);
      return preset === "neumorphism-in"
        ? `${inset}4px 4px 9px -2px ${dark}, ${inset}-4px -4px 9px -2px ${light}`
        : `4px 4px 9px -2px ${dark}, -4px -4px 9px -2px ${light}`;
    }
    default: return undefined;
  }
}

export const cardPaint = "var(--ha-card-background,var(--card-background-color,var(--primary-background-color)))";
export const sidebarPaint = "var(--sidebar-background-color,var(--primary-background-color))";
export function cardShadow(values: Values, surface = String(values["cards.color"] ?? values["palette.card"] ?? cardPaint)) {
  return surfaceShadow(values["cards.shadow"],surface,values["cards.opacity"]);
}
export function sidebarSurfaceShadow(values: Values, floating: boolean, surface = String(values["sidebar.color"] ?? values["palette.secondaryBackground"] ?? sidebarPaint)) {
  return surfaceShadow(values[floating?"sidebar.floatingShadow":"sidebar.shadow"],surface,values["sidebar.opacity"]);
}
