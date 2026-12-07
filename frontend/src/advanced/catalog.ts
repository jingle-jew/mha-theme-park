import { definitions, type Values } from "../registry";
import { advancedPrefix, cssNameForKey, validCssName } from "./validation";
import type { ThemeTokens } from "../adapters/tokens";

export interface VariableInfo {
  name: string;
  origin: string;
  inherited: string;
  declared: string;
  mapped: string[];
}

export const mappedVariables = new Map<string, string[]>();
for (const [key, definition] of Object.entries(definitions)) {
  if (!definition.token) continue;
  const name = "--" + definition.token;
  mappedVariables.set(name, [...(mappedVariables.get(name) ?? []), key]);
}

// Only direct, unambiguous tokens can share a typed preference. Composite
// effects (opacity, filters and multiple owners) must not lose information.
export function directPreference(name: string): string | undefined {
  const keys = mappedVariables.get(name);
  const key = keys?.length === 1 ? keys[0] : undefined;
  return key && (key.startsWith("palette.") || key.startsWith("shape.")) ? key : undefined;
}

export function variableKey(name: string): string {
  return advancedPrefix + name;
}

export function discoverVariables(tokens: ThemeTokens): VariableInfo[] {
  return tokens.withoutOverrides(() => {
    const found = new Map<string, VariableInfo>();
    const add = (name: string, origin: string, inherited = "", declared = "") => {
      if (!validCssName(name)) return;
      const old = found.get(name);
      if (old) {
        if (!old.inherited) old.inherited = inherited;
        if (!old.declared) old.declared = declared;
      } else if (found.size < 2500) {
        found.set(name, { name, origin, inherited, declared, mapped: mappedVariables.get(name) ?? [] });
      }
    };
    for (const name of mappedVariables.keys()) add(name, "Registre MHA");
    const sample = (element: Element) => {
      const computed = getComputedStyle(element);
      for (let i = 0; i < computed.length; i++) {
        const name = computed.item(i);
        if (name.startsWith("--")) add(name, element.localName, computed.getPropertyValue(name).trim());
      }
      if (element instanceof HTMLElement) {
        for (let i = 0; i < element.style.length; i++) {
          const name = element.style.item(i);
          if (name.startsWith("--")) add(name, element.localName, computed.getPropertyValue(name).trim(), element.style.getPropertyValue(name).trim());
        }
      }
    };
    sample(document.documentElement);
    // Bounded one-shot discovery of open surfaces, never a mutation observer.
    const queue: Element[] = [document.body];
    let inspected = 0;
    let sampled = 0;
    while (queue.length && inspected++ < 800 && sampled < 30) {
      const element = queue.shift()!;
      if (["home-assistant", "home-assistant-main", "ha-sidebar", "ha-card", "hui-root", "ha-dialog"].includes(element.localName)) {
        sample(element); sampled++;
      }
      queue.push(...Array.from(element.children).slice(0, 80));
      if (element.shadowRoot) queue.push(...Array.from(element.shadowRoot.children).slice(0, 80));
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  });
}

export function cssCycles(values: Values): string[] {
  const variables = new Map<string, string>();
  for (const [key, value] of Object.entries(values)) {
    const name = cssNameForKey(key);
    if (name && typeof value === "string") variables.set(name, value);
  }
  const done = new Set<string>(), active = new Set<string>(), cycles = new Set<string>();
  const visit = (name: string) => {
    if (active.has(name)) { cycles.add(name); return; }
    if (done.has(name)) return;
    active.add(name);
    for (const match of (variables.get(name) ?? "").matchAll(/var\(\s*(--[A-Za-z_][A-Za-z0-9_-]*)/gi)) {
      if (variables.has(match[1]!)) visit(match[1]!);
    }
    active.delete(name); done.add(name);
  };
  for (const name of variables.keys()) visit(name);
  return [...cycles];
}
