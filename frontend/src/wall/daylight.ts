import type { Hass, HassState } from "../ha";
import type { Mode, Values } from "../registry";

const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function wallMode(values: Values, ha: Mode, systemDark: boolean, sun: HassState | undefined, now = new Date()): Mode {
  switch (values["wall.mode"]) {
    case "light": return "light";
    case "dark": return "dark";
    case "system": return systemDark ? "dark" : "light";
    case "sun": return sun?.state === "below_horizon" ? "dark" : sun?.state === "above_horizon" ? "light" : ha;
    case "schedule": {
      const day = values["wall.day"];
      const night = values["wall.night"];
      if (typeof day !== "string" || typeof night !== "string" || day === night) return ha;
      const start = minutes(day);
      const end = minutes(night);
      const time = now.getHours() * 60 + now.getMinutes();
      const light = start < end ? time >= start && time < end : time >= start || time < end;
      return light ? "light" : "dark";
    }
    default: return ha;
  }
}

const fallback: Record<string, string> = {
  "primary-background-color": "Canvas",
  "secondary-background-color": "color-mix(in srgb,Canvas,CanvasText 8%)",
  "card-background-color": "color-mix(in srgb,Canvas,CanvasText 4%)",
  "primary-text-color": "CanvasText",
  "secondary-text-color": "color-mix(in srgb,CanvasText,Canvas 30%)",
  "disabled-text-color": "GrayText",
  "divider-color": "color-mix(in srgb,CanvasText 18%,transparent)",
  "sidebar-background-color": "Canvas",
  "app-header-background-color": "Canvas",
  "app-header-text-color": "CanvasText",
};

const overrideKeys: Record<string, string> = {
  "primary-background-color": "palette.background",
  "secondary-background-color": "palette.secondaryBackground",
  "card-background-color": "palette.card",
  "primary-text-color": "palette.text",
  "secondary-text-color": "palette.secondaryText",
  "disabled-text-color": "palette.disabledText",
  "divider-color": "palette.border",
  "sidebar-background-color": "sidebar.color",
  "app-header-background-color": "header.color",
};

/** Apply the few surface roles needed for a local color scheme. */
export function localScheme(hass: Hass, values: Values, mode: Mode): string {
  const themes = hass.themes as { theme?: string; themes?: Record<string, { modes?: Record<string, Record<string, unknown>> }> } | undefined;
  const native = themes?.theme ? themes.themes?.[themes.theme]?.modes?.[mode] : undefined;
  const roles = Object.entries(fallback).flatMap(([token, base]) => {
    const custom = values[overrideKeys[token] ?? ""];
    if (typeof custom === "string") return [];
    const color = native?.[token];
    const safe = typeof color === "string" && !/[;{}<>]/.test(color) && CSS.supports("color", color);
    return [`--${token}:${safe ? color : base}`];
  });
  return `color-scheme:${mode};${roles.join(";")};`;
}
