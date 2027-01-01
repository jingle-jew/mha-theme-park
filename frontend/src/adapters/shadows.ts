import type { Values } from "../registry";

/** Preserve existing preset identifiers. A shadow is a visual override only;
 * no preset changes the fill, border, radius, or other inherited preferences.
 * The contact layer is compact and the ambient layer fades with negative
 * spread, avoiding a uniform opaque halo around each surface. */
export function surfaceShadow(preset: unknown): string | undefined {
  switch (preset) {
    case "none": return "none";
    case "soft": return "0 1px 2px -1px rgb(0 0 0 / .12), 0 3px 8px -3px rgb(0 0 0 / .11)";
    case "lifted": return "0 2px 4px -1px rgb(0 0 0 / .15), 0 7px 18px -5px rgb(0 0 0 / .16)";
    default: return undefined;
  }
}

export const cardPaint = "var(--ha-card-background,var(--card-background-color,var(--primary-background-color)))";
export function cardShadow(values: Values) {
  return surfaceShadow(values["cards.shadow"]);
}
export function sidebarSurfaceShadow(values: Values, floating: boolean) {
  return surfaceShadow(values[floating?"sidebar.floatingShadow":"sidebar.shadow"]);
}
