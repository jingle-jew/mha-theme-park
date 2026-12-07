import { describe, expect, it } from "vitest";
import { definitions } from "../src/registry";
import { moduleIds, moduleKeys, moduleOf } from "../src/modules/registry";
import { Draft } from "../src/draft";
import { resolve, type PreferenceDocument } from "../src/preferences";
import type { Entry } from "../src/registry";

describe("module ownership", () => {
  it("assigns every existing setting to exactly one module", () => {
    const keys = moduleIds.flatMap(moduleKeys);
    expect(keys.sort()).toEqual(Object.keys(definitions).sort());
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("preserves identifiers and mode ownership", () => {
    expect(moduleOf("palette.primary@dark")).toBe("palette");
    expect(moduleOf("shape.cards")).toBe("shapes");
    expect(moduleOf("shape.tiles")).toBe("cards");
    expect(moduleOf("shape.buttons")).toBe("shapes");
    expect(moduleOf("icons.sidebar")).toBe("sidebar");
    expect(moduleOf("icons.settings")).toBe("global");
    expect(moduleOf("constructor")).toBeUndefined();
  });
});

describe("scoped module suspension", () => {
  it("removes only the suspended module and retains explicit overrides in storage", () => {
    const shared: PreferenceDocument = { owner: "shared", dashboard: "", revision: 1, entries: {
      "cards.opacity": { value: 0, apply: "frontend" },
      "shape.cards": { value: "0px", apply: "frontend" },
      "palette.primary": { value: "#aaa", apply: "frontend" },
      "module.cards.suspended": { value: true, apply: "frontend" },
    }};
    const personal: PreferenceDocument = { owner: "personal", dashboard: "lovelace", revision: 1, entries: {
      "module.cards.suspended": { value: false, apply: "dashboards" },
    }};
    expect(resolve([shared, personal], undefined, "light")).toEqual({ "palette.primary": "#aaa", "shape.cards": "0px" });
    expect(resolve([shared, personal], "other", "light")).toEqual({ "palette.primary": "#aaa", "shape.cards": "0px" });
    expect(resolve([shared, personal], "lovelace", "light")).toEqual({
      "cards.opacity": 0, "shape.cards": "0px", "palette.primary": "#aaa",
    });
    expect(shared.entries["cards.opacity"]?.value).toBe(0);
    shared.entries["module.shapes.suspended"] = { value: true, apply: "frontend" };
    expect(resolve([shared, personal], "lovelace", "light")).toEqual({ "cards.opacity": 0, "palette.primary": "#aaa" });
  });
});

describe("module drafts", () => {
  const base: PreferenceDocument = { owner: "personal", dashboard: "", revision: 2, entries: {} };
  const entry = (value: Entry["value"]): Entry => ({ value, apply: "frontend" });
  const cards = (key: string) => moduleOf(key) === "cards";
  const sidebar = (key: string) => moduleOf(key) === "sidebar";
  it("saves one module without committing other drafts", () => {
    const draft = new Draft(base);
    draft.edit("cards.opacity", entry(0));
    draft.edit("sidebar.floating", entry(false));
    const submitted = draft.documentFor(cards);
    expect(submitted.entries).toEqual({ "cards.opacity": entry(0) });
    draft.acknowledge(submitted, { ...submitted, revision: 3 }, cards);
    expect(draft.dirtyFor(cards)).toBe(false);
    expect(draft.dirtyFor(sidebar)).toBe(true);
    expect(draft.document.entries).toEqual({ "cards.opacity": entry(0), "sidebar.floating": entry(false) });
    draft.discard(sidebar);
    expect(draft.dirty).toBe(false);
  });
  it("preserves a newer edit made while a save is pending", () => {
    const draft = new Draft(base);
    draft.edit("cards.opacity", entry(10));
    const submitted = draft.documentFor(cards);
    draft.edit("cards.opacity", entry(20));
    draft.acknowledge(submitted, { ...submitted, revision: 3 }, cards);
    expect(draft.document.entries["cards.opacity"]).toEqual(entry(20));
    expect(draft.dirtyFor(cards)).toBe(true);
  });
  it("does not silently accept an unexpected saved revision", () => {
    const draft = new Draft(base);
    draft.edit("cards.opacity", entry(10));
    const submitted = draft.documentFor(cards);
    expect(() => draft.acknowledge(submitted, { ...submitted, revision: 4 }, cards)).toThrow();
    expect(draft.dirty).toBe(true);
  });
});
