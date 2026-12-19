import { describe, expect, it } from "vitest";
import { rulesFor, styleFlags } from "../src/adapters/styles";
import type { Values } from "../src/registry";

function styles(localName: string, values: Values) {
  const host = { localName, closest: (selector: string) => selector === "ha-panel-logbook" ? host : null,
    getRootNode: () => null };
  const root = { host, querySelector: () => null } as unknown as ShadowRoot;
  return rulesFor(root, values, styleFlags(values));
}

describe("native search, overlays and activity", () => {
  it("applies field shape and paint to the Web Awesome search surface", () => {
    const css = styles("ha-input-search", {"shape.fields":"0px","palette.card":"#123456"});
    expect(css).toContain("wa-input::part(base){border-radius:0px!important");
    expect(css).toContain("background-color:#123456!important");
    expect(styles("ha-input-search", {})).toBe("");
  });

  it("uses card paint for sticky labels and popups", () => {
    for (const tag of ["ha-picker-combo-box","ha-list-selectable-virtualized","ha-dropdown","ha-date-range-nav","ha-data-table"]) {
      expect(styles(tag, {"palette.card":"#123456"})).toContain("background-color:#123456!important");
    }
  });

  it("gates both timeline surfaces and preserves zero opacity", () => {
    for (const tag of ["ha-logbook-entry","ha-logbook-renderer"]) {
      const values = {"cards.opacity":0,"cards.color":"#123456","cards.blur":"7px"};
      expect(styles(tag, values)).toBe("");
      const css = styles(tag, {...values,"native.activity":true});
      expect(css).toContain("#123456 0%,transparent");
      expect(css).toContain("backdrop-filter:blur(7px)");
      expect(css).toContain("border-radius: var(--mha-records-radius)");
    }
  });
});
