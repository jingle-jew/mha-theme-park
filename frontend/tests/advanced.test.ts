import { describe, expect, it } from "vitest";
import { cssCycles, directPreference, variableKey } from "../src/advanced/catalog";
import { validCssName, validCssValue } from "../src/advanced/validation";
import { sanitizeEntries, setting, validValue } from "../src/registry";
import { moduleOf } from "../src/modules/registry";
import { resolve, type PreferenceDocument } from "../src/preferences";

describe("advanced variables", () => {
  it("validates bounded safe expressions and names", () => {
    for (const value of ["#123456", "0", "calc(2px + 3px)", "var(--primary-color)", "rgb(1 2 3 / 50%)", "linear-gradient(90deg, red, blue)"])
      expect(validCssValue(value), value).toBe(true);
    for (const value of ["url(https://example.org)", "red;display:none", "red!important", "x{}", "/*comment*/", "calc(1px", "expression(1)", "<svg>", "\\75rl(x)", "x".repeat(513)])
      expect(validCssValue(value), value).toBe(false);
    for (const name of ["--mha-private", "--x\n", "--x;bad", "--", "--x".repeat(70)]) expect(validCssName(name)).toBe(false);
    expect(validCssName("--my_own-variable")).toBe(true);
  });
  it("retains dynamic mode variants and respects scope and suspension", () => {
    const key = variableKey("--example");
    const document: PreferenceDocument = { owner: "personal", dashboard: "", revision: 1, entries: {
      [key]: { value: "0", apply: "frontend" },
      [key + "@dark"]: { value: "12px", apply: "frontend" },
    }};
    expect(moduleOf(key + "@dark")).toBe("advanced");
    expect(setting(key + "@unknown")).toBeUndefined();
    expect(validValue(setting(key)!, "0")).toBe(true);
    expect(sanitizeEntries(document.entries, false, false)).toEqual(document.entries);
    expect(resolve([document], undefined, "light")).toEqual({ [key]: "0" });
    expect(resolve([document], undefined, "dark")).toEqual({ [key]: "12px" });
    document.entries["module.advanced.suspended"] = { value: true, apply: "frontend" };
    expect(resolve([document], "home", "dark")).toEqual({});
  });
  it("maps direct tokens and does not flatten composite properties", () => {
    expect(directPreference("--ha-card-border-radius")).toBe("shape.cards");
    expect(directPreference("--primary-color")).toBe("palette.primary");
    expect(directPreference("--ha-card-background")).toBeUndefined();
    expect(directPreference("--ha-dialog-scrim-backdrop-filter")).toBeUndefined();
  });
  it("detects cycles among custom variables", () => {
    expect(cssCycles({ [variableKey("--a")]: "var(--b)", [variableKey("--b")]: "var(--a)" })).toHaveLength(1);
    expect(cssCycles({ [variableKey("--a")]: "var(--b)", [variableKey("--b")]: "3px" })).toEqual([]);
  });
});
