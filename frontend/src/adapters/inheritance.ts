import { definitions, type Values } from "../registry";
import { filterArgument, nativeDialogFilter } from "./dialog-filter";
import { sidebarBorder, sidebarRadius, sidebarShadow } from "./sidebar";
import { floatingHeaderBackground, usesFloatingHeaderBackground } from "./header";
import type { ThemeTokens } from "./tokens";

// Match native HA fallbacks here; these reads never become saved preferences.
// Component-specific/card-mod styles cannot be represented by one global value.
export function inheritedAppearance(tokens: ThemeTokens, values: Values): Record<string, string> {
  return tokens.withoutOverrides(() => {
    const result: Record<string, string> = {};
    const root = getComputedStyle(document.documentElement);
    for (const [key, definition] of Object.entries(definitions)) {
      if (definition.token) result[key] = root.getPropertyValue(`--${definition.token}`).trim();
    }
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;contain:strict";
    probe.setAttribute("aria-hidden", "true");
    probe.dataset.mhaOwned = "inheritance-probe";
    for (const [key, definition] of Object.entries(definitions)) {
      const value = values[key];
      if (definition.token && (key.startsWith("palette.") || key.startsWith("shape.")) && typeof value === "string") {
        probe.style.setProperty(`--${definition.token}`, value);
      }
    }
    document.documentElement.append(probe);
    const css = (property: string, expression: string): string => {
      probe.style.setProperty(property, expression);
      const value = getComputedStyle(probe).getPropertyValue(property).trim();
      probe.style.removeProperty(property);
      return value;
    };
    const chosen = (keys: string[], fallback: string) => {
      for (const key of keys) if (typeof values[key] === "string") return values[key] as string;
      return fallback;
    };
    const card = chosen(["cards.color", "palette.card"], "var(--ha-card-background,var(--card-background-color,white))");
    const surfaces: Record<string, string> = {
      cards: card,
      sidebar: chosen(["sidebar.color", "palette.secondaryBackground"], "var(--sidebar-background-color)"),
      header: values["header.sameAsPage"] === true
        ? chosen(values["background.kind"] === "solid" ? ["background.color", "palette.background"] : ["palette.background"], "var(--primary-background-color)")
        : usesFloatingHeaderBackground(values) ? floatingHeaderBackground(values) : chosen(["header.color"], "var(--app-header-background-color)"),
      "dialog.surface": chosen(["dialog.surfaceColor", "cards.color", "palette.card"], "var(--ha-dialog-surface-background,var(--card-background-color,var(--ha-color-surface-default)))"),
    };
    try {
      for (const [key, definition] of Object.entries(definitions)) {
        if (definition.token && definition.type === "color" && result[key]) {
          result[key] = css("color", `var(--${definition.token})`);
        }
      }
      result["palette.card"] ||= css("background-color", "var(--card-background-color,white)");
      result["charts.color"] = chosen(["palette.accent"], css("color", "var(--accent-color,var(--primary-color))"));
      const radii: Record<string, string> = {
        "shape.cards": "var(--ha-card-border-radius,var(--ha-border-radius-lg))",
        "shape.tiles": chosen(["shape.cards"], "var(--ha-card-border-radius,var(--ha-border-radius-lg))"),
        "shape.buttons": "var(--ha-button-border-radius,var(--ha-border-radius-pill))",
        "shape.chips": "var(--ha-assist-chip-container-shape,16px)",
        "shape.badges": "var(--ha-badge-border-radius,calc(var(--ha-badge-size,36px) / 2))",
        "shape.fields": "var(--ha-border-radius-sm)",
        "sidebar.radius": sidebarRadius,
      };
      for (const [key, expression] of Object.entries(radii)) result[key] = css("border-radius", expression);
      for (const [prefix, expression] of Object.entries(surfaces)) {
        const color = css("background-color", expression);
        result[prefix === "dialog.surface" ? "dialog.surfaceColor" : `${prefix}.color`] = color;
        // Background alpha is the native surface opacity, not the element's opacity
        // (which would also fade its text and controls).
        const alpha = /^rgba\(/.test(color) || color.includes("/")
          ? /(?:,|\/)\s*([\d.]+)(%)?\s*\)$/.exec(color) : null;
        result[prefix === "dialog.surface" ? "dialog.surfaceOpacity" : `${prefix}.opacity`] =
          alpha ? String(Number((Number(alpha[1]) * (alpha[2] ? 1 : 100)).toFixed(2))) : "100";
      }
      result["cards.border"] = css("color", "var(--ha-card-border-color,var(--divider-color,#e0e0e0))");
      // Border width computes to zero without a border style on the probe.
      probe.style.borderTopStyle = "solid";
      result["cards.borderWidth"] = css("border-top-width", "var(--ha-card-border-width,1px)");
      result["sidebar.border"] = css("color", "var(--divider-color)");
      result["sidebar.floatingBorder"] = css("color", sidebarBorder);
      result["sidebar.floatingBorderWidth"] = "1px";
      result["sidebar.title"] = "Home Assistant";
      probe.style.borderBottom = "var(--app-header-border-bottom,none)";
      result["header.border"] = getComputedStyle(probe).borderBottomColor;
      result["header.divider"] = getComputedStyle(probe).borderBottomWidth === "0px" ? "Non" : "Oui";
      if (usesFloatingHeaderBackground(values)) result["header.sameAsPage"] = "Oui";
      probe.style.removeProperty("border-bottom");
      const filters: Record<string, string> = {
        "cards.blur": "var(--ha-card-backdrop-filter,none)",
        "sidebar.blur": "none",
        "header.blur": "var(--app-header-backdrop-filter,none)",
        "dialog.surfaceBlur": "var(--ha-dialog-surface-backdrop-filter,none)",
      };
      for (const [key, expression] of Object.entries(filters)) {
        const filter = css("backdrop-filter", expression);
        // Keep compound filters visible rather than inventing a matching slider value.
        result[key] = filter === "none" ? "0px" : /^blur\(([^)]+)\)$/.exec(filter)?.[1] ?? filter;
      }
      const scrim = nativeDialogFilter(root, (filter) => css("backdrop-filter", filter));
      result["dialog.blur"] = filterArgument(scrim, "blur") ?? "0px";
      const brightness = filterArgument(scrim, "brightness");
      const percent = brightness ? parseFloat(brightness) * (brightness.endsWith("%") ? 1 : 100) : 100;
      result["dialog.brightness"] = `${Number(percent.toFixed(6))}%`;
      result["cards.shadow"] = css("box-shadow", "var(--ha-card-box-shadow,none)");
      result["sidebar.shadow"] = "none";
      result["sidebar.floatingShadow"] = css("box-shadow", sidebarShadow);
      result["header.shadow"] = root.getPropertyValue("--bar-box-shadow").trim()
        ? css("box-shadow", "var(--bar-box-shadow)") : "Selon le défilement";
      const background = css("background", "var(--lovelace-background,var(--primary-background-color))");
      result["background.color"] = chosen(["palette.background"], css("background-color", "var(--primary-background-color)"));
      result["background.kind"] = background.includes("gradient(") ? "Dégradé" : background.includes("url(") ? "Image" : "Couleur unie";
      result["background.image"] = /url\(["']?(.*?)["']?\)/.exec(background)?.[1] ?? "";
      result["background.blur"] = "0px";
      result["background.dim"] = "0";
      result["sidebar.dividers"] = "Oui";
      result["frame.margin"] = "14px";
      result["frame.radius"] = "24px";
      result["frame.border"] = css("color", "color-mix(in srgb,var(--divider-color) 72%,transparent)");
      for (const [key, definition] of Object.entries(definitions)) {
        if (result[key]) continue;
        if (definition.type === "boolean") result[key] = "Non";
        if (definition.type === "enum") result[key] = "Natif";
      }
      result["wall.mode"] = "Home Assistant";
      result["wall.saverDelay"] = "120";
      result["wall.dimLevel"] = "30";
      result["wall.saverDim"] = "78";
      return result;
    } finally {
      probe.remove();
    }
  });
}
