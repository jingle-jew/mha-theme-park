import { describe, expect, it } from "vitest";
import { Draft } from "../src/draft";
import { resolve, type PreferenceDocument } from "../src/preferences";
import { definitions, imageUrl, sanitizeEntries, validValue, type Entry } from "../src/registry";
import { themeTokens } from "../src/adapters/tokens";
import { headerAppearance, hasHeaderAppearance } from "../src/adapters/header";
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
    expect(themeTokens(values)).toBe(":root{--ha-card-background:transparent!important;--ha-card-border-radius:0px!important;--ha-dialog-surface-background:transparent!important}");
  });

  it("inherits legacy calendar styling until explicitly overridden", () => {
    const legacy = document("shared", "", {"native.todo": entry(true, "frontend")});
    expect(resolve([legacy], undefined, "light")).toMatchObject({"native.todo":true,"native.calendar":true});
    const calendar = document("personal", "", {"native.calendar": entry(false, "frontend")});
    expect(resolve([legacy,calendar], undefined, "light")).toMatchObject({"native.todo":true,"native.calendar":false});
    expect(resolve([document("personal","",{"native.calendar":entry(true,"frontend"),"native.todo":entry(false,"frontend")})],undefined,"light")).toMatchObject({"native.todo":false,"native.calendar":true});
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

  it("extends legacy global header appearance to native pages without leaking dashboard overrides", () => {
    const legacy = { "header.color": entry("#112233"), "header.opacity": entry(0), "header.sameAsPage": entry(false), "header.actions": entry(true) };
    const migrated = sanitizeEntries(legacy, false, false);
    expect(migrated).toEqual({
      "header.color": entry("#112233", "frontend"), "header.opacity": entry(0, "frontend"),
      "header.sameAsPage": entry(false, "frontend"), "header.actions": entry(true),
    });
    expect(sanitizeEntries(legacy, false, true)).toEqual(legacy);
    const docs = [document("shared", "", legacy), document("personal", "lab-alt", { "header.color": entry("#fff") })];
    expect(resolve(docs, undefined, "light")).toEqual({ "header.color": "#112233", "header.opacity": 0, "header.sameAsPage": false });
    expect(resolve(docs, "lab-alt", "light")["header.color"]).toBe("#fff");
    expect(resolve(docs, "lovelace", "light")["header.color"]).toBe("#112233");
  });

  it("resolves one header appearance for native pages and dashboards", () => {
    expect(hasHeaderAppearance({ "header.actions": true })).toBe(false);
    expect(headerAppearance({}, false, false)).toMatchObject({ color: undefined, filter: undefined, shadow: undefined, separator: undefined, extend: false });
    const values = { "header.color": "#112233", "header.opacity": 40, "header.blur": "8px", "header.shadow": "soft", "header.divider": false };
    const dashboard = headerAppearance(values, true, true);
    expect(headerAppearance(values, true, false)).toEqual(dashboard);
    expect(dashboard).toMatchObject({ band: "color-mix(in srgb,#112233 40%,transparent)", bandBlur: "blur(8px)", separator: "none", extend: true });
    expect(headerAppearance({ "header.color": "#112233", "header.opacity": 100 }, true, false).band).toBe("#112233");
    expect(headerAppearance({ "header.color": "#112233", "header.opacity": 0 }, false, true).color).toBe("transparent");
    expect(headerAppearance({ "header.sameAsPage": false }, true, false).band).toBe("var(--mha-header-inherited-bg,var(--app-header-background-color,var(--primary-color)))");
    expect(headerAppearance({ "header.sameAsPage": true }, true, false).color).toBe("var(--primary-background-color)");
    expect(headerAppearance({ "header.sameAsPage": true }, true, true).color).toBe("var(--primary-background-color)");
    expect(headerAppearance({ "header.sameAsPage": true, "header.blur": "6px" }, true, true)).toMatchObject({ bandBlur: "blur(6px)", extend: true });
  });

  it("honors header opacity independently of page matching and floating sidebar", () => {
    for (const floating of [false,true]) for (const dashboard of [false,true]) {
      const prefs = {"header.sameAsPage":true,"header.color":"#123456","sidebar.floating":floating};
      const paint = "var(--primary-background-color)";
      for (const opacity of [0,25,50,75,100]) {
        const color = opacity === 0 ? "transparent" : opacity === 100 ? paint : `color-mix(in srgb,${paint} ${opacity}%,transparent)`;
        expect(headerAppearance({...prefs,"header.opacity":opacity},floating,dashboard)).toMatchObject({color,band:color});
      }
    }
    expect(headerAppearance({"header.sameAsPage":true,"background.kind":"solid","background.color":"#abc","header.opacity":100},true,true).color).toBe("#abc");
    for (const kind of ["gradient","image"]) {
      expect(headerAppearance({"header.sameAsPage":true,"background.kind":kind,"header.opacity":50},true,true).color).toBe("color-mix(in srgb,var(--primary-background-color) 50%,transparent)");
    }
    expect(headerAppearance({"sidebar.floating":true,"header.opacity":100},true,true).color).toBe("var(--primary-background-color)");
  });

  it("merges maps per individual image or series key", () => {
    const result = resolve([
      document("shared", "", { "icons.sidebar": entry({ lovelace: "mdi:home", history: "mdi:history" }) }),
      document("device", "", { "icons.sidebar": entry({ lovelace: "mdi:view-dashboard" }) }),
    ], "lovelace", "light");
    expect(result["icons.sidebar"]).toEqual({ lovelace: "mdi:view-dashboard", history: "mdi:history" });
  });

  it("accepts bounded single-line sidebar titles as text", () => {
    const title = definitions["sidebar.title"]!;
    expect(validValue(title, "Chez nous <3 🏠")).toBe(true);
    expect(validValue(title, "🏠".repeat(80))).toBe(true);
    for (const value of [false, "", " \u00a0 ", "\ufeff", "A\nB", "A\u2028B", "\ud800", "🏠".repeat(81)]) {
      expect(validValue(title, value)).toBe(false);
    }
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
      "palette.primary": entry("#01020300"), "cards.opacity": entry(0), "screensaver.clock": entry(true),
      "header.color": entry("red;display:none"), "shape.cards@dark": entry("8px"), "buttons.hover": entry("transparent", "frontend"),
      "native.activity": entry(true, "frontend"), "native.history": entry(true),
    }, false, true);
    expect(entries).toEqual({ "palette.primary": entry("#01020300"), "cards.opacity": entry(0) });
    expect(validValue(definitions["title.visible"]!, 0)).toBe(false);
    expect(validValue(definitions["cards.opacity"]!, Infinity)).toBe(false);
    expect(imageUrl('https://example.org/x.png");color:red')).toBe(false);
    expect(imageUrl("//example.org")).toBe(false);
    expect(imageUrl("https://name:password@example.org/image")).toBe(false);
    expect(imageUrl("/local/approved-image.jpg")).toBe(true);
    expect(sanitizeEntries({ "native.activity": entry(false, "frontend") }, false, false))
      .toEqual({ "native.activity": entry(false, "frontend") });
    expect(themeTokens({ "dialog.blur": "0px" })).toBe(":root{--ha-dialog-scrim-backdrop-filter:blur(0px)!important}");
    expect(themeTokens({ "palette.card": "#aabbcc", "cards.color": "#123456", "dialog.surfaceOpacity": 0 }))
      .toContain("--ha-dialog-surface-background:color-mix(in srgb,#123456 0%,transparent)!important");
    expect(themeTokens({ "palette.card": "#aabbcc", "dialog.surfaceColor": "transparent" }))
      .toContain("--ha-dialog-surface-background:transparent!important");
  });

  it("generates contrasting text and independent light and dark palettes from valid seeds", () => {
    expect(generatePalette("transparent", "light")).toBeUndefined();
    const roles = Object.keys(definitions).filter((key) => key.startsWith("palette.") && definitions[key]?.type==="color").sort();
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
        .map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
      return .2126 * channels[0]! + .7152 * channels[1]! + .0722 * channels[2]!;
    };
    const contrast = (first: unknown, second: unknown) => {
      const values = [luminance(String(first)), luminance(String(second))];
      return (Math.max(...values) + .05) / (Math.min(...values) + .05);
    };
    for (const seed of ["#000", "#fff", "#328184", "#f00", "#0f0", "#00f", "#ff0", "#ac674f"]) {
      const dark = generatePalette(seed, "dark")!;
      const light = generatePalette(seed, "light")!;
      expect(dark["palette.background"]).not.toBe(light["palette.background"]);
      for (const palette of [light, dark]) {
        expect(Object.keys(palette).sort()).toEqual(roles);
        expect(contrast(palette["palette.primary"], palette["palette.onPrimary"])).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette["palette.text"], palette["palette.background"])).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette["palette.secondaryText"], palette["palette.secondaryBackground"])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});


describe("derived palette tokens",()=>{
  it("bridges the native icon, chart and semantic roles without recoloring unrelated states",()=>{
    const css=themeTokens({"palette.primary":"#865957","palette.accent":"#a67b6e","palette.error":"#a12233","palette.warning":"#8a5500","palette.success":"#267344","palette.inactive":"#666666","palette.active":"#915555","palette.info":"#356789"});
    for(const value of ["--state-icon-color:#865957","--graph-color-1:#a67b6e","--state-icon-error-color:#a12233","--ha-color-fill-danger-loud-resting:#a12233","--ha-color-on-warning-normal:#8a5500","--ha-color-border-success-loud:#267344","--state-active-color:#915555","--state-inactive-color:#666666","--info-color:#356789"])expect(css).toContain(value+"!important");
    expect(css).not.toContain("--state-alarm_control_panel");
    expect(css).not.toContain("--graph-color-2");
    expect(themeTokens({"charts.grid":false})).toBe("");
    expect(themeTokens({"palette.accent":"#334455"})).toContain("--state-icon-color:#334455!important");
  });
});
