import { definitions, type Values } from "../registry";
import { dialogScrimToken, nativeDialogFilter, overrideDialogFilter } from "./dialog-filter";

export function themeTokens(values: Values, nativeScrim: string[] = []): string {
  const tokens = new Map<string, string>();
  for (const [key, def] of Object.entries(definitions)) {
    const value = values[key];
    if (def.token && typeof value === "string" && (key.startsWith("palette.") || key.startsWith("shape."))) {
      tokens.set(def.token, value);
    }
  }
  if (typeof values["palette.secondaryBackground"] === "string") {
    tokens.set("sidebar-background-color", values["palette.secondaryBackground"]);
  }
  const primary = values["palette.primary"];
  if (typeof primary === "string") {
    const quietFill = (strength: number) => `color-mix(in srgb,${primary} ${strength}%,var(--primary-background-color))`;
    tokens.set("ha-color-on-primary-quiet", primary);
    tokens.set("ha-color-on-primary-normal", primary);
    tokens.set("ha-color-fill-primary-normal-resting", quietFill(14));
    tokens.set("ha-color-fill-primary-normal-hover", quietFill(22));
    tokens.set("ha-color-fill-primary-normal-active", quietFill(18));
    tokens.set("ha-color-border-primary-loud", primary);
    tokens.set("ha-color-fill-primary-loud-resting", primary);
    tokens.set("ha-color-fill-primary-loud-hover", `color-mix(in srgb,${primary} 85%,var(--primary-text-color))`);
    tokens.set("ha-color-fill-primary-loud-active", primary);
  }
  if (typeof values["palette.onPrimary"] === "string") {
    tokens.set("ha-color-on-primary-loud", values["palette.onPrimary"]);
  }
  const blur = values["dialog.blur"];
  const brightness = values["dialog.brightness"];
  if (typeof blur === "string" || typeof brightness === "number") {
    tokens.set(dialogScrimToken, overrideDialogFilter(nativeScrim,
      typeof blur === "string" ? blur : undefined, typeof brightness === "number" ? brightness : undefined));
  }
  if (typeof values["dialog.surfaceBlur"] === "string") {
    tokens.set("ha-dialog-surface-backdrop-filter", `blur(${values["dialog.surfaceBlur"]})`);
  }
  const surfaceColor = values["dialog.surfaceColor"];
  const surfaceOpacity = values["dialog.surfaceOpacity"];
  const cardColor = values["cards.color"] ?? values["palette.card"];
  if (typeof surfaceColor === "string" || typeof surfaceOpacity === "number" || typeof cardColor === "string") {
    const color = typeof surfaceColor === "string" ? surfaceColor : typeof cardColor === "string" ? cardColor :
      "var(--ha-card-background,var(--card-background-color,var(--ha-color-surface-default)))";
    tokens.set("ha-dialog-surface-background", typeof surfaceOpacity === "number"
      ? `color-mix(in srgb,${color} ${surfaceOpacity}%,transparent)` : color);
  }
  return tokens.size ? `:root{${[...tokens].map(([token, value]) => `--${token}:${value}!important`).join(";")}}` : "";
}

export class ThemeTokens {
  #style?: HTMLStyleElement;
  #css = "";

  apply(values: Values): void {
    const nativeScrim = typeof values["dialog.blur"] === "string" || typeof values["dialog.brightness"] === "number"
      ? this.withoutOverrides(() => {
        const root = document.documentElement;
        return nativeDialogFilter(getComputedStyle(root), (filter) => {
          const probe = document.createElement("div");
          probe.dataset.mhaOwned = "dialog-filter-probe";
          probe.hidden = true;
          probe.style.backdropFilter = filter;
          root.append(probe);
          try {
            return getComputedStyle(probe).getPropertyValue("backdrop-filter");
          } finally {
            probe.remove();
          }
        });
      }) : [];
    const css = themeTokens(values, nativeScrim);
    if (css === this.#css) return;
    this.#css = css;
    if (!css) {
      this.#style?.remove();
      this.#style = undefined;
      return;
    }
    if (!this.#style) {
      this.#style = document.createElement("style");
      this.#style.dataset.mha = "tokens";
      document.head.append(this.#style);
    }
    this.#style.textContent = css;
  }

  inherited(token: string): string {
    return this.withoutOverrides(() => getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim());
  }

  withoutOverrides<T>(read: () => T): T {
    const style = this.#style?.sheet;
    const disabled = style?.disabled ?? false;
    if (style) style.disabled = true;
    try {
      return read();
    } finally {
      if (style) style.disabled = disabled;
    }
  }
}
