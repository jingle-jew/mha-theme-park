import type { Values } from "../registry";

type ColorInput = HTMLElement & { value: string; name: string };

/** Display effective MHA colors without writing HA's saved theme preferences. */
export class ProfileColors {
  #original = new Map<ColorInput, { original: string; applied: string }>();

  apply(panels: Set<HTMLElement>, values: Values): void {
    const active = new Set<ColorInput>();
    for (const panel of panels) {
      for (const input of panel.shadowRoot?.querySelectorAll<ColorInput>('ha-input[type="color"]') ?? []) {
        const color = values[input.name === "primaryColor" ? "palette.primary" : input.name === "accentColor" ? "palette.accent" : ""];
        if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) continue;
        const previous = this.#original.get(input);
        const original = previous && input.value === previous.applied ? previous.original : input.value;
        this.#original.set(input, { original, applied: color });
        active.add(input);
        if (input.value !== color) input.value = color;
      }
    }
    for (const [input, previous] of this.#original) if (!active.has(input)) {
      if (input.value === previous.applied) input.value = previous.original;
      this.#original.delete(input);
    }
  }
}
