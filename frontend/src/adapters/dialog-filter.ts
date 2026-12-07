export const dialogScrimToken = "ha-dialog-scrim-backdrop-filter";

export function nativeDialogFilter(root: CSSStyleDeclaration, compute: (filter: string) => string): string[] {
  const filter = root.getPropertyValue(`--${dialogScrimToken}`).trim() ||
    root.getPropertyValue("--dialog-backdrop-filter").trim();
  const computed = compute(filter);
  if (computed !== "none" || !/brightness\([^)]*px\s*\)/i.test(filter)) return filterFunctions(computed);
  // Some themes express a brightness factor with a trailing px. Interpret it
  // when showing or editing the setting, leaving the native theme intact.
  const normalized = filterFunctions(filter).map((part) =>
    part.replace(/^brightness\(\s*(\d*\.?\d+)\s*px\s*\)$/i, "brightness($1)"));
  return filterFunctions(compute(normalized.join(" ")));
}

export function filterFunctions(filter: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  // Quoted strings and escaped characters may contain parentheses in url().
  for (const match of filter.matchAll(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|[()]/g)) {
    if (match[0] === "(") depth++;
    if (match[0] !== ")") continue;
    depth--;
    if (depth === 0) {
      const end = match.index + 1;
      parts.push(filter.slice(start, end).trim());
      start = end;
    }
  }
  return filter.slice(start).trim() ? [] : parts;
}

export function filterArgument(parts: string[], name: string): string | undefined {
  return parts.find((part) => part.startsWith(`${name}(`))?.slice(name.length + 1, -1);
}

export function overrideDialogFilter(parts: string[], blur?: string, brightness?: number): string {
  const overrides = new Map<string, string>();
  if (blur !== undefined) overrides.set("blur", `blur(${blur})`);
  if (brightness !== undefined) overrides.set("brightness", `brightness(${brightness}%)`);
  const replaced = new Set<string>();
  const filter = parts.flatMap((part) => {
    const name = part.slice(0, part.indexOf("("));
    const override = overrides.get(name);
    if (override === undefined) return [part];
    if (replaced.has(name)) return [];
    replaced.add(name);
    return [override];
  });
  for (const [name, override] of overrides) if (!replaced.has(name)) filter.push(override);
  return filter.join(" ");
}
