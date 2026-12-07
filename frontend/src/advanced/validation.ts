const cssName = /^--[A-Za-z_][A-Za-z0-9_-]{0,126}$/;
const functions = new Set(["var", "calc", "min", "max", "clamp", "rgb", "rgba", "hsl", "hsla",
  "hwb", "lab", "lch", "oklab", "oklch", "color", "color-mix", "linear-gradient", "radial-gradient",
  "conic-gradient", "blur", "brightness", "contrast", "saturate", "opacity", "drop-shadow"]);

export function validCssName(name: string): boolean {
  return cssName.test(name) && !name.includes("\n") && !name.startsWith("--mha-");
}

/** Conservative grammar: no strings, escapes, literal URLs, comments or declarations. */
export function validCssValue(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim() || value.length > 512 ||
      /[^A-Za-z0-9_#.,%+*/() -]/.test(value) || value.includes("/*") || value.includes("*/")) return false;
  let depth = 0;
  for (const char of value) {
    if (char === "(" && ++depth > 12) return false;
    if (char === ")" && --depth < 0) return false;
  }
  if (depth !== 0) return false;
  return [...value.matchAll(/([A-Za-z_][A-Za-z0-9_-]*) *\(/g)].every(match => functions.has(match[1]!.toLowerCase()));
}

export const advancedPrefix = "advanced.css.";
export function cssNameForKey(key: string): string | undefined {
  if (!key.startsWith(advancedPrefix)) return;
  const name = key.split("@")[0]!.slice(advancedPrefix.length);
  return validCssName(name) ? name : undefined;
}
