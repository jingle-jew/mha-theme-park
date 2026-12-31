import { definitions, type Values } from "../registry";
import { filterArgument, nativeDialogFilter } from "./dialog-filter";
import { frameRadius } from "./frame";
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
      result["sidebar.position"] = getComputedStyle(document.documentElement).direction === "rtl" ? "Right" : "Left";
      result["sidebar.notificationsPosition"] = "Follow sidebar";
      probe.style.borderBottom = "var(--app-header-border-bottom,none)";
      result["header.border"] = getComputedStyle(probe).borderBottomColor;
      result["header.divider"] = getComputedStyle(probe).borderBottomWidth === "0px" ? "No" : "Yes";
      result["header.sameAsPage"] = usesFloatingHeaderBackground(values) ? "Yes" : "No";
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
        ? css("box-shadow", "var(--bar-box-shadow)") : "On scroll";
      const background = css("background", "var(--lovelace-background,var(--primary-background-color))");
      result["background.color"] = chosen(["palette.background"], css("background-color", "var(--primary-background-color)"));
      result["background.kind"] = background.includes("gradient(") ? "Gradient" : background.includes("url(") ? "Image" : "Solid color";
      result["background.image"] = /url\(["']?(.*?)["']?\)/.exec(background)?.[1] ?? "";
      result["background.fit"] = "Fill";
      result["background.zoom"] = "100";
      result["background.positionX"] = result["background.positionY"] = "50";
      result["background.blur"] = "0px";
      result["background.dim"] = "0";
      result["sidebar.dividers"] = "Yes";
      result["frame.margin"] = "14px";
      result["frame.radius"] = css("border-top-left-radius", frameRadius(values,true));
      result["frame.border"] = css("color", "color-mix(in srgb,var(--divider-color) 72%,transparent)");
      // These are MHA-owned effects, not guesses about arbitrary HA widgets.
      result["native.floatingHeader"] = values["sidebar.floating"] === true ? "Yes" : "No";
      result["header.clockStyle"] = "Digital clock";
      for (const key of ["header.clockDate", "header.clockWeekday", "header.clockBlink", "header.clockSeconds"])
        result[key] = "No";
      for (const key of ["sidebar.floating","sidebar.notificationsFloating","sidebar.notificationsTransparent","header.actions","header.clock","frame.enabled",
        "native.floatingLists","native.activity","native.history","native.todo","native.calendar","native.mediaFloating","native.settingsCards","native.settingsIcons","native.collapsibleAlerts","gauges.minMax"])
        result[key] = "No";
      for (const key of ["tiles.slider","tabs.style","buttons.chip","buttons.button","buttons.badge","fields.style","charts.style","gauges.style"])
        result[key] = "Native";
      const bars=values["charts.style"]==="vertical-bars"||values["charts.style"]==="horizontal-bars";
      // HA's native chart theme defines these stable defaults; the editor
      // uses observed component-specific options when available.
      result["charts.lineWidth"]="1.5";
      result["charts.smooth"]="No";
      result["charts.color"]=css("color",chosen(["palette.accent","palette.primary"],"var(--graph-color-1,var(--color-1,var(--primary-color)))"));
      result["charts.barInterval"] = bars||values["charts.barMethod"]!==undefined ? "Automatic" : "None";
      result["charts.barMethod"] = "Mean";
      result["charts.barSpacing"] = "30";
      if(values["charts.style"]==="filled")result["charts.fill"]="24";
      result["gauges.color"]=css("color",chosen(["palette.primary"],"var(--primary-color)"));
      if(values["gauges.style"]==="graduated"){
        result["gauges.ticks"]="Yes";
        result["gauges.thickness"]="12px";
      }else if(values["gauges.style"]==="vertical-slider"||values["gauges.style"]==="horizontal-slider"){
        result["gauges.thickness"]="14px";
      }
      result["screensaver.delay"] = "120";
      result["screensaver.clock"] = "Yes";
      result["screensaver.dim"] = "78";
      result["screensaver.blur"] = "0px";
      result["screensaver.backgroundTransparency"] = "0";
      return result;
    } finally {
      probe.remove();
    }
  });
}
