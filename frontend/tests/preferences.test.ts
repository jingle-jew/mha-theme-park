import { describe, expect, it } from "vitest";
import { Draft } from "../src/draft";
import { resolve, type PreferenceDocument } from "../src/preferences";
import { definitions, imageUrl, sanitizeEntries, validValue, type Entry } from "../src/registry";
import { themeTokens } from "../src/adapters/tokens";
import { generatePalette } from "../src/panel/palette";

const entry = (value: Entry["value"], apply: Entry["apply"] = "dashboards"): Entry => ({ value, apply });
const document = (owner: PreferenceDocument["owner"], dashboard: string, entries: PreferenceDocument["entries"]): PreferenceDocument =>
  ({ owner, dashboard, entries, revision: 0 });

describe("differential preferences", () => {
  it("emits nothing before a choice and retains explicit transparent and zero", () => {
    expect(themeTokens(resolve([], "lovelace", "light"))).toBe("");
    const values = resolve([document("personal", "", {
      "palette.card": entry("transparent"), "shape.cards": entry("0px"), "header.sameAsPage": entry(false), "cards.opacity": entry(0),
    })], "lovelace", "light");
    expect(values).toEqual({
      "palette.card": "transparent", "shape.cards": "0px", "header.sameAsPage": false, "cards.opacity": 0,
    });
    expect(themeTokens(values)).toBe(":root{--ha-card-background:transparent!important;--ha-card-border-radius:0px!important}");
  });

  it("resolves all five precedence levels for each key and selects the mode within each profile", () => {
    const docs = [
      document("shared", "", { "palette.primary": entry("#a00"), "palette.primary@dark": entry("#b00"), "palette.accent": entry("#000", "frontend") }),
      document("shared", "lab-alt", { "palette.primary": entry("#0a0"), "cards.opacity": entry(90) }),
      document("personal", "", { "palette.primary": entry("#00a"), "palette.primary@dark": entry("#00b"), "cards.blur": entry("4px") }),
      document("personal", "lab-alt", { "palette.primary": entry("#b0a"), "title.visible": entry(true), "cards.blur": entry("0px") }),
      document("device", "", { "title.visible": entry(false), "palette.primary@light": entry("#ccc") }),
    ];
    expect(resolve(docs, "lab-alt", "light")).toMatchObject({ "palette.primary": "#ccc", "cards.opacity": 90, "cards.blur": "0px", "title.visible": false });
    expect(resolve(docs, "lab-alt", "dark")["palette.primary"]).toBe("#b0a");
    expect(resolve(docs, "lovelace", "dark")["palette.primary"]).toBe("#00b");
    expect(resolve(docs, undefined, "dark")).toEqual({ "palette.accent": "#000" });
    expect(resolve(docs.slice(0, 1), "lab-alt", "dark")["palette.primary"]).toBe("#b00");
  });

  it("merges maps per individual image or series key", () => {
    const result = resolve([
      document("shared", "", { "icons.sidebar": entry({ lovelace: "mdi:home", history: "mdi:history" }) }),
      document("device", "", { "icons.sidebar": entry({ lovelace: "mdi:view-dashboard" }) }),
    ], "lovelace", "light");
    expect(result["icons.sidebar"]).toEqual({ lovelace: "mdi:view-dashboard", history: "mdi:history" });
  });

  it("rebases only explicitly edited keys and discards a reset when the lower profile is current", () => {
    const base = document("personal", "", { "palette.primary": entry("#aaa") });
    const draft = new Draft(base);
    draft.edit("palette.primary", undefined);
    draft.rebase({ ...base, revision: 2, entries: { ...base.entries, "cards.opacity": entry(18) } });
    expect(draft.document.entries).toEqual({ "cards.opacity": entry(18) });
    expect(base.entries).toEqual({ "palette.primary": entry("#aaa") });
    expect(draft.document.revision).toBe(2);
    draft.rebase({ ...base, revision: 3, entries: {} });
    expect(draft.dirty).toBe(false);
  });

  it("rejects untyped, unscoped, arbitrary CSS and device fields in server data", () => {
    const raw = JSON.parse('{"__proto__":{"value":"bad","apply":"frontend"}}');
    const entries = sanitizeEntries({
      ...raw,
      "palette.primary": entry("#01020300"), "cards.opacity": entry(0), "wall.enabled": entry(true),
      "header.color": entry("red;display:none"), "shape.cards@dark": entry("8px"), "buttons.hover": entry("transparent", "frontend"),
    }, false, true);
    expect(entries).toEqual({ "palette.primary": entry("#01020300"), "cards.opacity": entry(0) });
    expect(validValue(definitions["title.visible"]!, 0)).toBe(false);
    expect(validValue(definitions["cards.opacity"]!, Infinity)).toBe(false);
    expect(imageUrl('https://example.org/x.png");color:red')).toBe(false);
    expect(imageUrl("//example.org")).toBe(false);
    expect(imageUrl("https://name:password@example.org/image")).toBe(false);
    expect(imageUrl("/local/approved-image.jpg")).toBe(true);
  });

  it("generates all palette roles only when the generator is called with a valid seed", () => {
    expect(generatePalette("transparent", "light")).toBeUndefined();
    const colors = generatePalette("#328184", "dark")!;
    expect(Object.keys(colors).sort()).toEqual(Object.keys(definitions).filter((key) => key.startsWith("palette.")).sort());
    expect(colors["palette.primary"]).toBe("#328184");
    expect(colors["palette.background"]).not.toBe(generatePalette("#328184", "light")?.["palette.background"]);
  });
});
