import { definitions, type Values } from "../registry";

export function themeTokens(values: Values): string {
  const tokens = new Map<string, string>();
  for (const [key, def] of Object.entries(definitions)) {
    const value = values[key];
    if (def.token && typeof value === "string" && (key.startsWith("palette.") || key.startsWith("shape."))) {
      tokens.set(def.token, value);
    }
  }
  return tokens.size ? `:root{${[...tokens].map(([token, value]) => `--${token}:${value}!important`).join(";")}}` : "";
}

export class ThemeTokens {
  #style?: HTMLStyleElement;
  #css = "";

  apply(values: Values): void {
    const css = themeTokens(values);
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
    const style = this.#style?.sheet;
    if (style) style.disabled = true;
    try {
      return getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
    } finally {
      if (style) style.disabled = false;
    }
  }
}
