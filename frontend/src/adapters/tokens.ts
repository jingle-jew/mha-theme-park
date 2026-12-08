import { definitions, type Values } from "../registry";
import { headerTextOn } from "./header";
import { cssNameForKey, validCssValue } from "../advanced/validation";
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
    const ink = headerTextOn(primary);
    if (ink && values["palette.onPrimary"] === undefined) {
      tokens.set("ha-color-on-primary-loud", ink);
      tokens.set("text-primary-color", ink);
    }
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
  // Native state icons do not inherit primary-color by default. Scope the
  // bridge to explicitly customized palette roles; leave domain-specific
  // alarm, battery and light colors alone.
  const accent = values["palette.accent"];
  if(typeof primary==="string")tokens.set("state-icon-color",primary);
  else if(typeof accent==="string")tokens.set("state-icon-color",accent);
  if(typeof accent==="string")tokens.set("graph-color-1",accent);
  else if(typeof primary==="string")tokens.set("graph-color-1",primary);
  for(const [key,role] of [["palette.primary","primary"],["palette.success","success"],["palette.warning","warning"],["palette.error","danger"]] as const){
    const color=values[key];
    if(typeof color!=="string")continue;
    const tint=(percent:number)=>`color-mix(in srgb,${color} ${percent}%,var(--primary-background-color))`;
    const ink=headerTextOn(color);
    for(const [strength,percent] of [["quiet",8],["normal",16],["loud",100]] as const){
      tokens.set(`ha-color-border-${role}-${strength}`,strength==="loud"?color:tint(strength==="quiet"?24:55));
      for(const [state,delta] of [["resting",0],["hover",8],["active",4]] as const)
        tokens.set(`ha-color-fill-${role}-${strength}-${state}`,strength==="loud"&&state==="hover"?`color-mix(in srgb,${color} 85%,var(--primary-text-color))`:strength==="loud"?color:tint(percent+delta));
      if(strength!=="loud")tokens.set(`ha-color-on-${role}-${strength}`,color);
      else if(ink)tokens.set(`ha-color-on-${role}-loud`,ink);
    }
  }
  if(typeof primary==="string")tokens.set("ha-color-text-link",primary);
  // Keep legacy and semantic roles aligned without recoloring functional
  // domain-specific colors (e.g. an armed alarm or a low battery).
  const disabled=values["palette.disabledText"];
  if(typeof disabled==="string")tokens.set("state-icon-unavailable-color",disabled);
  const error=values["palette.error"];
  if(typeof error==="string")tokens.set("state-icon-error-color",error);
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
  #advancedStyle?: HTMLStyleElement;
  #advancedSignature = "";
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
    this.#applyAdvanced(values);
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
      if (this.#advancedStyle) document.head.insertBefore(this.#style, this.#advancedStyle);
      else document.head.append(this.#style);
    }
    this.#style.textContent = css;
  }

  #applyAdvanced(values: Values): void {
    const entries: [string, string][] = [];
    for (const [key, value] of Object.entries(values)) {
      const name = cssNameForKey(key);
      if (name && validCssValue(value)) entries.push([name, value]);
    }
    const signature = JSON.stringify(entries);
    if (signature === this.#advancedSignature) return;
    this.#advancedSignature = signature;
    this.#advancedStyle?.remove();
    this.#advancedStyle = undefined;
    if (!entries.length) return;
    const style = document.createElement("style");
    style.dataset.mha = "advanced";
    document.head.append(style);
    const sheet = style.sheet;
    if (!sheet) { style.remove(); return; }
    sheet.insertRule(":root{}", 0);
    const rule = sheet.cssRules[0] as CSSStyleRule;
    for (const [name, value] of entries) rule.style.setProperty(name, value, "important");
    this.#advancedStyle = style;
  }

  inherited(token: string): string {
    return this.withoutOverrides(() => getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim());
  }

  withoutOverrides<T>(read: () => T): T {
    const styles = [this.#style?.sheet, this.#advancedStyle?.sheet].filter((sheet): sheet is CSSStyleSheet => !!sheet);
    const previous = styles.map(sheet => sheet.disabled);
    for (const sheet of styles) sheet.disabled = true;
    try {
      return read();
    } finally {
      styles.forEach((sheet, index) => { sheet.disabled = previous[index]!; });
    }
  }
}
