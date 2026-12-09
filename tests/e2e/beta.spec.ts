import {swatch,chooseColor,expectSwatch,setVisualSlider,visualSlider} from "./visual-controls";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";
import { base, connect, installIntegration, login, uninstallIntegration, viewerCredentials, type LabSocket, type Tokens } from "../lab/provision.mjs";
import type { Entries, Entry } from "../../frontend/src/registry";
import type { DocumentKey, Snapshot } from "../../frontend/src/preferences";

let tokens: Tokens;
let socket: LabSocket;
const { version } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };

const setting = (value: Entry["value"], apply: Entry["apply"] = "dashboards"): Entry => ({ value, apply });
const personal: DocumentKey = { owner: "personal", dashboard: "" };
const shared: DocumentKey = { owner: "shared", dashboard: "" };
const dashboardId = process.env.MHA_LAB_DASHBOARD ?? "lab-main";
const dashboard = "/" + dashboardId + "/main";
const subview = "/" + dashboardId + "/sub";
const doc = (snapshot: Snapshot, key: DocumentKey) => snapshot.documents.find((item) => item.owner === key.owner && item.dashboard === key.dashboard);
const get = (ws = socket) => ws.call<Snapshot>({ type: "mha_theme_park/get" });

async function write(key: DocumentKey, entries: Entries, ws = socket): Promise<Snapshot> {
  const old = await get(ws);
  return ws.call<Snapshot>({ type: "mha_theme_park/put", ...key, revision: doc(old, key)?.revision ?? 0, entries });
}

async function reset(ws = socket): Promise<void> {
  const current = await get(ws);
  for (const owner of ["personal", "shared"] as const) {
    const revisions = Object.fromEntries(current.documents.filter((item) => item.owner === owner).map((item) => [item.dashboard, item.revision]));
    await ws.call({ type: "mha_theme_park/reset_all", owner, revisions });
  }
  if (!current.enabled) await ws.call({ type: "mha_theme_park/enable", revision: current.controlRevision, enabled: true });
}

async function authenticate(page: Page, auth = tokens): Promise<void> {
  await page.addInitScript((data) => {
    if (!localStorage.getItem("hassTokens")) localStorage.setItem("hassTokens", JSON.stringify(data));
  }, auth);
}

const testPages: Record<string,string> = {"Cartes":"cards","Sidebar":"sidebar","En-tête":"header","Onglets":"tabs","Palette":"palette","Mise en forme":"shapes","Arrière-plan":"background","Graphiques":"charts","Jauges":"gauges","Global":"global","Écran de veille":"screensaver","Avancé":"advanced","Portée":"portee","Importer / exporter":"transfer","Diagnostics":"diagnostic"};
const pageId = (name: string) => testPages[name];
const pagePath = (id: string) => "/mha-theme-park" + (id === "home" ? "" : "/" + (id === "portee" ? "scope" : id === "diagnostic" ? "diagnostics" : id));
const tab = (page: Page, name: string) => page.locator(`[data-mha-page="${pageId(name) ?? "__missing__"}"]`);
async function openTab(page: Page, name: string) {
  const id = pageId(name);
  if (!id) throw Error("Unknown module " + name);
  if (new URL(page.url()).pathname === pagePath(id)) return;
  if (new URL(page.url()).pathname !== pagePath("home")) {
    await page.getByRole("button", { name: "Retour à Theme Park", exact: true }).click();
  }
  await tab(page,name).click();
  await expect(page).toHaveURL(url => url.pathname === pagePath(id));
}
const nativeSelect = (page:Page,id:string) => page.locator(`mha-theme-park-editor ha-select[id="${id}"]`);
async function chooseNative(page:Page,id:string,value:string) {
  const field=nativeSelect(page,id);
  await field.click();
  const index=await field.locator("ha-dropdown-item").evaluateAll((items,v)=>items.findIndex((item:any)=>item.value===v),value);
  expect(index).toBeGreaterThanOrEqual(0);
  await field.locator("ha-dropdown-item").nth(index).click();
}
const selectedLabel = (page:Page,id:string) => nativeSelect(page,id).evaluate((el:any)=>el.options.find((o:any)=>o.value===el.value)?.label);
async function setSwitch(control: import("@playwright/test").Locator, checked: boolean) {
  if (await control.isChecked() !== checked) await control.press("Space");
  if (checked) await expect(control).toBeChecked();
  else await expect(control).not.toBeChecked();
}
const nativeSlider = (page:Page,id:string) => page.locator(`mha-theme-park-editor ha-slider[id="${id}"]`).getByRole("slider");
const cssVar = (page: Page, key: string) => page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), key);
const changeTheme = (page: Page, theme: string, dark: boolean) => page.locator("home-assistant").evaluate((element, detail) => {
  element.dispatchEvent(new CustomEvent("settheme", { detail, bubbles: true, composed: true }));
}, { theme, dark });

async function waitDashboard(page: Page): Promise<void> {
  await expect(page.getByText("Lab controls", { exact: true })).toBeVisible();
}

async function openPanel(page: Page): Promise<void> {
  await page.goto("/mha-theme-park");
  await expect(page.getByRole("heading", { name: "Theme Park" })).toBeVisible();
  await expect(tab(page, "Cartes")).toBeVisible();
}

async function expand(page: Page, name: string): Promise<void> {
  const module = ({ "Couleurs individuelles": "Palette", "Rayons individuels": "Mise en forme", "Cartes": "Cartes", "En-tête": "En-tête", "Barre latérale": "Sidebar" } as Record<string, string>)[name];
  if (module) await openTab(page, module);
  const section = page.locator("mha-theme-park-editor").getByRole("region", { name, exact: true });
  await expect(section).toBeVisible();
}

async function shadowCounts(page: Page): Promise<{ native: number; mha: number }> {
  return page.evaluate(() => {
    let native = 0, mha = document.querySelectorAll("style[data-mha]").length;
    const root = document.querySelector("home-assistant");
    function read(node: Element | ShadowRoot) {
      if (node instanceof ShadowRoot) {
        native++;
        mha += node.querySelectorAll("style[data-mha],style[data-mha-owned]").length;
      }
      for (const element of node.querySelectorAll("*")) if (element.shadowRoot) read(element.shadowRoot);
    }
    if (root?.shadowRoot) read(root.shadowRoot);
    return { native, mha };
  });
}

function pixels(before: Buffer, after: Buffer) {
  const original = PNG.sync.read(before);
  const empty = PNG.sync.read(after);
  expect([empty.width, empty.height]).toEqual([original.width, original.height]);
  let changed = 0, largestChannelDelta = 0;
  for (let index = 0; index < original.data.length; index += 4) {
    const delta = Math.max(...[0, 1, 2, 3].map((channel) =>
      Math.abs(original.data[index + channel]! - empty.data[index + channel]!)));
    if (delta) changed++;
    largestChannelDelta = Math.max(largestChannelDelta, delta);
  }
  return { changed, ratio: changed / (original.width * original.height), largestChannelDelta };
}

test.beforeAll(async () => {
  tokens = await login();
  socket = await connect(tokens);
  await expect.poll(async () => {
    const config = await socket.call<{ state: string }>({ type: "get_config" });
    const snapshot = await get().catch(() => undefined);
    return { state: config.state, available: snapshot?.available };
  }, { timeout: 45_000 }).toEqual({ state: "RUNNING", available: true });
  const config = await socket.call<{ title: string }>({ type: "lovelace/config", url_path: dashboardId })
    .catch(() => { throw Error("The lab dashboard is not ready. Run tests/lab/persistence.mjs after provisioning."); });
  expect(config.title).toBe("MHA Lab");
});
test.afterAll(() => socket?.close());
test.beforeEach(async ({ page }) => {
  await reset();
  await authenticate(page);
});

test("bare HA and empty installation preserve the dashboard and load only the bootstrap", async ({ page, browser }, info) => {
  const configuration = await socket.call<{ version: string }>({ type: "get_config" });
  await info.attach("Verified versions", { contentType: "application/json",
    body: JSON.stringify({ homeAssistant: configuration.version, browser: browser.version() }) });
  const entries = await socket.call<{ entry_id: string }[]>({ type: "config_entries/get", domain: "mha_theme_park" });
  expect(entries).toHaveLength(1);
  await uninstallIntegration(tokens, entries[0]!.entry_id);
  const card = page.locator("hui-entities-card").filter({ hasText: "Lab controls" }).first();
  const header = page.locator("hui-root .toolbar").first();
  try {
    await page.goto(dashboard);
    await waitDashboard(page);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => !!customElements.get("mha-theme-park-panel"))).toBe(false);
    const bare = { card: await card.screenshot({ animations: "disabled" }), header: await header.screenshot({ animations: "disabled" }) };
    await installIntegration(tokens);
    await page.reload();
    await waitDashboard(page);
    await page.waitForFunction(() => !!customElements.get("mha-theme-park-panel"));
    await page.evaluate(() => document.fonts.ready);
    const empty = { card: await card.screenshot({ animations: "disabled" }), header: await header.screenshot({ animations: "disabled" }) };
    await info.attach("Home Assistant card before installation", { body: bare.card, contentType: "image/png" });
    await info.attach("Same native card with empty preferences", { body: empty.card, contentType: "image/png" });
    await info.attach("Home Assistant toolbar before installation", { body: bare.header, contentType: "image/png" });
    await info.attach("Same native toolbar with empty preferences", { body: empty.header, contentType: "image/png" });
    const cardPixels = pixels(bare.card, empty.card);
    const toolbarPixels = pixels(bare.header, empty.header);
    await info.attach("Native surface pixel comparison", { contentType: "application/json",
      body: JSON.stringify({ card: cardPixels, toolbar: toolbarPixels }) });
    expect(cardPixels.changed).toBe(0);
    // Independent renders can differ by a few lightly antialiased glyph pixels.
    expect(toolbarPixels.ratio).toBeLessThanOrEqual(0.0005);
    expect(toolbarPixels.largestChannelDelta).toBeLessThanOrEqual(32);
    expect((await shadowCounts(page)).mha).toBe(0);
    const modules = await page.evaluate(() => performance.getEntriesByType("resource").filter(({ name }) => name.includes("/mha_theme_park/")).map(({ name }) => new URL(name).pathname));
    expect(modules).toEqual([`/mha_theme_park/${version}/mha-theme-park.js`]);
    await page.getByRole("tab", { name: "Sensors" }).click();
    await expect(page.getByText("Humidity", { exact: true })).toBeVisible();
  } finally {
    if (!(await socket.call<unknown[]>({ type: "config_entries/get", domain: "mha_theme_park" })).length) await installIntegration(tokens);
  }
});

test("scope precedence, dynamic theme inheritance, native reset and recovery", async ({ page }) => {
  await page.goto(dashboard);
  await waitDashboard(page);
  await changeTheme(page, "default", false);
  await expect.poll(() => cssVar(page, "--primary-background-color")).not.toBe("#151e26");
  await write(shared, { "palette.primary": setting("#297888", "frontend") });
  await write(personal, {
    "palette.primary": setting("#a75127"), "palette.secondaryText@dark": setting("#d5a5ff"),
    "cards.opacity": setting(0), "shape.cards": setting("0px"),
  });
  await write({ owner: "personal", dashboard: "lab-alt" }, { "palette.primary": setting("#85942d") });
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#a75127");
  await expect(page.locator("hui-entities-card ha-card").first()).toHaveCSS("border-radius", "0px");
  await changeTheme(page, "Lab modes", true);
  await expect.poll(() => cssVar(page, "--primary-background-color")).toBe("#151e26");
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#a75127");
  await expect.poll(() => cssVar(page, "--secondary-text-color")).toBe("#d5a5ff");
  await page.goto("/lab-alt/alternate");
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#85942d");
  await page.goto("/config");
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#297888");
  await page.goto(dashboard + "?mha_safe=1");
  await waitDashboard(page);
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#80d4bd");
  await expect(page.locator("style[data-mha=tokens]")).toHaveCount(0);
  await openPanel(page);
  await openTab(page, "Diagnostics");
  await page.getByRole("button", { name: "Réactiver dans cet onglet" }).click();
  await page.goto(dashboard);
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#a75127");
  await write(personal, { "shape.cards": setting("0px") });
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#297888");
  await expect(page.locator("hui-entities-card ha-card").first()).toHaveCSS("border-radius", "0px");
  await reset();
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#80d4bd");
  await expect.poll(async () => (await shadowCounts(page)).mha).toBe(0);
  await changeTheme(page, "default", false);
});

test("editor displays inherited native RGB colors without saving overrides", async ({ page }) => {
  await openPanel(page);
  await changeTheme(page, "Lab RGB", true);
  await expand(page, "Couleurs individuelles");
  try {
    await expectSwatch(page,"palette.primary","#cba6f7");
    await expectSwatch(page,"palette.accent","#f5c2e7");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await changeTheme(page, "Lab modes", false);
    await expectSwatch(page,"palette.primary","#006b56");
  } finally {
    await changeTheme(page, "default", false);
  }
});

test("shape presets include card radius without changing the Cards module", async ({ page }) => {
  await openPanel(page);
  await changeTheme(page, "default", false);
  await write(personal, { "cards.opacity": setting(70), "shape.tiles": setting("11px") });
  await openTab(page, "Mise en forme");
  const radius = nativeSlider(page,"shape.cards");
  await expect(radius).toBeVisible();
  await expect(radius).toHaveAttribute("aria-valuenow",/^[0-9]+$/);
  await visualSlider(page,"shape-preset").press("End");
  await expect(radius).toHaveAttribute("aria-valuenow","30");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  const saved = doc(await get(), personal)!.entries;
  expect(saved["shape.cards"]?.value).toBe("30px");
  expect(saved["shape.tiles"]?.value).toBe("11px");
  expect(saved["cards.opacity"]?.value).toBe(70);
  await openTab(page, "Cartes");
  await expect(radius).toHaveCount(0);
  await expect(page.getByLabel("Rayon des tuiles", { exact: true })).toBeVisible();
  await page.goto(dashboard);
  const card=page.locator("hui-gauge-card ha-card").first();
  await expect(card).toHaveCSS("border-top-left-radius","30px");
  await write(personal, {...saved, "module.shapes.suspended":setting(true)});
  await expect(card).not.toHaveCSS("border-top-left-radius","30px");
  await write(personal, {...saved, "module.cards.suspended":setting(true)});
  await expect(card).toHaveCSS("border-top-left-radius","30px");
});

test("editor displays native appearance and preserves inherited zero and false values", async ({ page }) => {
  await openPanel(page);
  await changeTheme(page, "Lab appearance", false);
  try {
    await expand(page, "Rayons individuels");
    await expect(nativeSlider(page,"shape.cards")).toHaveAttribute("aria-valuenow","22");
    await openTab(page, "Mise en forme");
    await expect(nativeSlider(page,"shape.fields")).toHaveAttribute("aria-valuenow","9");
    await expand(page, "Cartes");
    const opacity = nativeSlider(page,"cards.opacity");
    const blur = nativeSlider(page,"cards.blur");
    await expect(opacity).toHaveAttribute("aria-valuenow","50");
    await expect(blur).toHaveAttribute("aria-valuenow","19");
    await expect(nativeSlider(page,"cards.borderWidth")).toHaveAttribute("aria-valuenow","3");
    await expectSwatch(page,"cards.border","#abcdef");
    await expect.poll(()=>selectedLabel(page,"cards.shadow")).toContain("4px 12px");
    await expect(opacity).toHaveAttribute("aria-valuenow","50");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await write(shared, { "cards.opacity": setting(0), "cards.blur": setting("0px"),
      "cards.color": setting("transparent"), "shape.cards": setting("0px"), "header.divider": setting(false) });
    await expect(opacity).toHaveAttribute("aria-valuenow","0");
    await expect(blur).toHaveAttribute("aria-valuenow","0");
    await expectSwatch(page,"cards.color","transparent");
    await openTab(page, "Mise en forme");
    await expect(nativeSlider(page,"shape.cards")).toHaveAttribute("aria-valuenow","0");
    await openTab(page, "Cartes");
    await setVisualSlider(opacity,25);
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await page.getByRole("button", { name: "Réinitialiser · Opacité du fond des cartes", exact: true }).click();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(opacity).toHaveAttribute("aria-valuenow","0");
    await expect.poll(async()=>doc(await get(),personal)?.entries??{}).toEqual({});
    await openTab(page, "Mise en forme");
    await expect(nativeSlider(page,"dialog.blur")).toHaveAttribute("aria-valuenow","34");
    await expect(nativeSlider(page,"dialog.surfaceBlur")).toHaveAttribute("aria-valuenow","13");
    await expect(nativeSlider(page,"dialog.surfaceOpacity")).toHaveAttribute("aria-valuenow","0");
    await expand(page, "En-tête");
    await expect(page.getByLabel("Séparateur d’en-tête", { exact: true })).not.toBeChecked();
    await expect(nativeSlider(page,"header.blur")).toHaveAttribute("aria-valuenow","9");
    await expect.poll(()=>selectedLabel(page,"header.shadow")).toContain("2px 8px");
    await write(shared, {});
    await openTab(page, "Mise en forme");
    await expect(nativeSlider(page,"dialog.surfaceOpacity")).toHaveAttribute("aria-valuenow","40");
    await openTab(page, "En-tête");
    await expect(page.getByLabel("Séparateur d’en-tête", { exact: true })).toBeChecked();
  } finally {
    await reset();
    await changeTheme(page, "default", false);
  }
});

test("dialog brightness and blur inherit and override independently", async ({ page }) => {
  await openPanel(page);
  await openTab(page, "Mise en forme");
  const brightness = nativeSlider(page,"dialog.brightness");
  const blur = nativeSlider(page,"dialog.blur");
  try {
    await changeTheme(page, "Lab dialog brightness", false);
    await expect(brightness).toHaveAttribute("aria-valuenow","42");
    await expect(blur).toHaveAttribute("aria-valuenow","0");
    await changeTheme(page, "Lab dialog filters", false);
    await expect(brightness).toHaveAttribute("aria-valuenow","65");
    await expect(blur).toHaveAttribute("aria-valuenow","22");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});

    await brightness.press("Home");
    await chooseNative(page,"preview-dashboard",dashboardId);
    await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
    await page.locator("hui-gauge-card ha-card").first().click();
    const dialog = page.locator("ha-more-info-dialog ha-dialog wa-dialog dialog");
    const backdrop = () => dialog.evaluate((node) => getComputedStyle(node, "::backdrop").backdropFilter);
    await expect.poll(backdrop).toBe("saturate(1.4) brightness(0) blur(7px)");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
    await openTab(page, "Mise en forme");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    expect(doc(await get(), personal)?.entries["dialog.brightness"]?.value).toBe(0);

    await page.goto(dashboard);
    await page.locator("hui-gauge-card ha-card").first().click();
    await expect.poll(backdrop).toBe("saturate(1.4) brightness(0) blur(7px)");
    await changeTheme(page, "Lab appearance", false);
    await expect.poll(backdrop).toBe("blur(11px) brightness(0)");
    await changeTheme(page, "Lab dialog filters", false);
    await openPanel(page);
    await openTab(page, "Mise en forme");
    await expect(brightness).toHaveAttribute("aria-valuenow","0");
    await page.getByRole("button", { name: "Réinitialiser · Luminosité derrière les dialogues", exact: true }).click();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await expect(brightness).toHaveAttribute("aria-valuenow","65");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});

    await page.goto(dashboard);
    await page.locator("hui-gauge-card ha-card").first().click();
    await expect.poll(backdrop).toBe("saturate(1.4) brightness(0.65) blur(7px)");
    await write(personal, { "dialog.blur": setting("0px") });
    await expect.poll(backdrop).toBe("saturate(1.4) brightness(0.65) blur(0px)");
    await write(personal, {});
    await expect.poll(backdrop).toBe("saturate(1.4) brightness(0.65) blur(7px)");
  } finally {
    await reset();
    await changeTheme(page, "default", false);
  }
});

test("dialog brightness leaves a translucent dialog over the original background", async ({ page, browserName }) => {
  const surface = {
    "dialog.surfaceColor": setting("#eff1f5", "frontend"),
    "dialog.surfaceOpacity": setting(40, "frontend"),
    "dialog.surfaceBlur": setting("12px", "frontend"),
  };
  await write(personal, surface);
  await page.goto(dashboard);
  await waitDashboard(page);
  await page.locator("hui-gauge-card ha-card").first().click();
  const dialog = page.locator("ha-more-info-dialog ha-dialog wa-dialog dialog");
  const clip = () => dialog.evaluate((node) => getComputedStyle(node, "::backdrop").clipPath);
  await expect.poll(clip).toMatch(/^path\(evenodd/);
  await dialog.evaluate((node) => {
    const background = document.createElement("div");
    background.style.cssText = "position:fixed;inset:0;z-index:10000;background:#e0e0e0;pointer-events:none";
    document.body.append(background);
    const marker = document.createElement("span");
    marker.id = "mha-test-dialog-color";
    marker.style.cssText = "position:absolute;top:76px;right:48px;width:18px;height:18px;background:#9628d2;z-index:2";
    node.append(marker);
  });
  const marker = await page.locator("#mha-test-dialog-color").boundingBox();
  expect(marker).toBeTruthy();
  const sample = async () => {
    const png = PNG.sync.read(await page.screenshot({ animations: "disabled", scale: "css" }));
    const pixel = (x: number, y: number) => {
      const offset = (Math.floor(y) * png.width + Math.floor(x)) * 4;
      return [...png.data.subarray(offset, offset + 3)];
    };
    return { surface: pixel(marker!.x + 25, marker!.y + 8), content: pixel(marker!.x + 8, marker!.y + 8),
      backdrop: pixel(png.width - 10, png.height - 10) };
  };
  const withBrightness = (value: number) => write(personal, { ...surface, "dialog.brightness": setting(value, "frontend") });
  await withBrightness(100);
  await expect.poll(clip).toBe("none");
  const neutral = await sample();
  await withBrightness(0);
  await expect.poll(clip).toMatch(/^path\(evenodd/);
  const dark = await sample();
  expect(neutral.content).toEqual([150, 40, 210]);
  expect(dark.content).toEqual(neutral.content);
  expect(dark.surface).toEqual(neutral.surface);
  // Linux headless Firefox and WebKit report the filter without painting it in screenshots.
  if (browserName === "chromium") {
    expect(neutral.backdrop).toEqual([224, 224, 224]);
    expect(dark.backdrop).toEqual([0, 0, 0]);
  }
  const previous = await clip();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(clip).not.toBe(previous);
  await page.mouse.click(10, 600);
  await expect(dialog).toBeHidden();
  await page.locator("hui-gauge-card ha-card").first().click();
  await expect.poll(clip).toMatch(/^path\(evenodd/);
  await write(personal, {});
  await expect.poll(clip).toBe("none");
});

test("editor previews, cancels, saves, reloads and resets with accessible controls", async ({ page }, info) => {
  await openPanel(page);
  await changeTheme(page, "default", false);
  await openTab(page, "Palette");
  await expect(page.getByRole("button", { name: "Brume" })).toBeVisible();
  await openTab(page, "Mise en forme");
  await expect(visualSlider(page,"shape-preset")).toBeVisible();
  await expand(page, "Couleurs individuelles");
  const input = swatch(page,"palette.primary").locator("span");
  const original = await input.evaluate(e=>getComputedStyle(e).backgroundColor);
  await chooseColor(page,"palette.primary","#44aabb");
  await expect(page.getByText("Modifications non enregistrées")).toBeVisible();
  await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#44aabb");
  expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
  await expand(page, "Couleurs individuelles");
  await expectSwatch(page,"palette.primary","#44aabb");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(input).toHaveCSS("background-color",original);
  await chooseColor(page,"palette.primary","#884422");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  await page.reload();
  await expand(page, "Couleurs individuelles");
  await expectSwatch(page,"palette.primary","#884422");
  await expect(page.locator("mha-theme-park-editor .setting-scope")).toHaveCount(0);
  await page.getByRole("button", { name: "Réinitialiser · Couleur primaire" }).click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(input).toHaveCSS("background-color",original);
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    const editor = page.locator("mha-theme-park-editor");
    await expect.poll(() => editor.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(2);
    if (width === 320 || width === 1440) await info.attach(`Editor ${width}px`, { body: await page.screenshot(), contentType: "image/png" });
  }
  // Audit the default HA theme, not a previous fixture’s deliberately translucent custom theme.
  await changeTheme(page, "default", false);
  await expect(page.locator("mha-theme-park-editor .module-section ha-card").first()).toHaveCSS("background-color","rgb(255, 255, 255)");
  const report = await new AxeBuilder({ page }).analyze();
  await info.attach("Editor accessibility violations", { contentType: "application/json", body: JSON.stringify(report.violations) });
  const belongsToEditor = ({ target }: { target: unknown }) => JSON.stringify(target).includes("mha-theme-park-editor");
  expect(report.passes.some(({ nodes }) => nodes.some(belongsToEditor))).toBe(true);
  expect(report.violations.flatMap((violation) => violation.nodes.filter(belongsToEditor)
    .filter(({ target }) => !(violation.id === "aria-allowed-role" && JSON.stringify(target).includes("ha-top-app-bar-fixed") && JSON.stringify(target).includes("#actions")))
    .map(({ target }) => ({ id: violation.id, target })))).toEqual([]);
});

test("tile slider styles preview, inherit and preserve the native HA control", async ({ page }, info) => {
  const url = "/lab-alt/alternate";
  const key = "tiles.slider";
  const tile = page.locator("hui-tile-card ha-control-slider");
  const slider = tile.locator('#slider[role="slider"]');
  const track = tile.locator(".slider-track-background");
  const other = page.locator("hui-entities-card ha-slider");
  const applied = tile.locator('style[data-mha="shadow"]');
  await page.goto(url);
  await expect(slider).toBeVisible();
  const native = {
    radius: await slider.evaluate((node) => getComputedStyle(node).borderRadius),
    height: await track.evaluate((node) => getComputedStyle(node).height),
  };
  const capture = async (name: string) => info.attach(name, { body: await slider.screenshot(), contentType: "image/png" });
  await expect(applied).toHaveCount(0);
  await capture("Natif");

  await openPanel(page);
  await expand(page, "Cartes");
  const choice = nativeSelect(page,"tiles.slider");
  await expect.poll(()=>choice.evaluate((el:any)=>el.options.map((o:any)=>o.label))).toEqual(["Natif", "OneUI", "Material"]);
  await chooseNative(page,"tiles.slider","oneui");
  await chooseNative(page,"preview-dashboard","lab-alt");
  await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
  await expect(slider).toHaveCSS("border-radius", "999px");
  await expect(track).toHaveCSS("height", native.height);
  await capture("OneUI");
  expect(doc(await get(), personal)?.entries[key]).toBeUndefined();
  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();

  await expand(page, "Cartes");
  await chooseNative(page,"tiles.slider","material");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  expect(doc(await get(), personal)?.entries[key]).toEqual(setting("material"));
  await page.goto(url);
  await expect(track).toHaveCSS("height", "16px");
  await expect.poll(() => slider.evaluate((node) => getComputedStyle(node, "::before").content)).toBe('""');
  await capture("Material");
  await expect(other).toBeVisible();
  await expect(other.locator("style[data-mha]")).toHaveCount(0);
  const heading = page.locator("hui-heading-card").filter({ hasText: "Alternate lab heading" });
  await expect(heading).toBeVisible();
  await expect(heading.locator("style[data-mha]")).toHaveCount(0);

  const temperature = async () => {
    const states = await socket.call<{ entity_id: string; state: string }[]>({ type: "get_states" });
    return Number(states.find(({ entity_id }) => entity_id === "input_number.lab_temperature")?.state);
  };
  await slider.press("End");
  await expect.poll(temperature).toBe(50);
  const bounds = (await slider.boundingBox())!;
  await slider.click({ position: { x: Math.round(bounds.width / 2), y: Math.round(bounds.height / 2) } });
  await expect.poll(temperature).toBeGreaterThanOrEqual(14);
  await expect.poll(temperature).toBeLessThanOrEqual(16);

  await tile.evaluate((node) => { (node as HTMLElement & { mode: string }).mode = "cursor"; });
  await expect(tile.locator(".slider-track-cursor")).toBeVisible();
  await expect(track).toHaveCSS("height", native.height);

  await write(shared, { [key]: setting("oneui") });
  await write(personal, { [key]: setting("native") });
  await expect(applied).toHaveCount(0);
  await expect(slider).toHaveCSS("border-radius", native.radius);
  await expect(track).toHaveCSS("height", native.height);
  await openPanel(page);
  await expand(page, "Cartes");
  await page.getByRole("button", { name: "Réinitialiser · Style des curseurs de tuile" }).click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  expect(doc(await get(), personal)?.entries[key]).toBeUndefined();
  await page.goto(url);
  await expect(slider).toHaveCSS("border-radius", "999px");
  await write(shared, {});
  await expect(applied).toHaveCount(0);
  await expect(slider).toHaveCSS("border-radius", native.radius);
});

test("header, icons and navigation can be customized and restored", async ({ page }) => {
  await write(personal, {
    "tabs.style": setting("hidden"), "tabs.content": setting("both"), "header.actions": setting(true),
    "header.color": setting("#2e4e58"), "header.divider": setting(false),
    "background.kind": setting("solid"), "background.color": setting("#ddeeee"), "frame.enabled": setting(true), "frame.margin": setting("10px"),
    "icons.sidebar": setting({ [dashboardId]: "mdi:rocket-launch" }),
  });
  await page.goto(dashboard);
  await waitDashboard(page);
  await expect(page.locator("ha-sidebar [data-mha-original-icon]").first()).toBeHidden();
  await expect(page.locator("ha-sidebar ha-icon[data-mha-owned]").first()).toBeVisible();
  await expect(page.locator("hui-root .header")).toHaveCSS("background-color", "rgb(46, 78, 88)");
  await expect(page.locator("home-assistant-main ha-drawer").first()).toHaveCSS("margin-left", "10px");
  await page.getByText("Vues", { exact: true }).click();
  await page.getByRole("link", { name: "Sensors" }).click();
  await expect(page.getByText("Humidity", { exact: true })).toBeVisible();
  await page.goto(subview);
  await expect(page.locator("ha-icon-button-arrow-prev")).toBeVisible();
  await page.goto(dashboard + "?edit=1");
  await expect(page.locator("hui-root .toolbar ha-button.exit-edit-mode")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Sensors" })).toBeVisible();
  await page.goto(dashboard);
  await write(personal, {});
  await expect.poll(async () => (await shadowCounts(page)).mha).toBe(0);
  await expect(page.getByRole("tab", { name: "Sensors" })).toBeVisible();
});

test("heading cards keep a transparent surface while other cards are customized", async ({ page }) => {
  const config = await socket.call<{ views: { cards?: unknown[] }[] }>({ type: "lovelace/config", url_path: dashboardId });
  const modified = structuredClone(config);
  modified.views[0]!.cards!.unshift({ type: "heading", heading: "Lab heading" });
  await socket.call({ type: "lovelace/config/save", url_path: dashboardId, config: modified });
  try {
    await write(personal, { "cards.color": setting("#ff0000"), "cards.blur": setting("12px"), "cards.borderWidth": setting("4px") });
    await page.goto(dashboard);
    const heading = page.locator("hui-heading-card ha-card").first();
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(heading).toHaveCSS("backdrop-filter", "none");
    await expect(heading).toHaveCSS("border-top-width", "0px");
    await expect(page.locator("hui-entities-card ha-card").first()).toHaveCSS("backdrop-filter", "blur(12px)");
  } finally {
    await socket.call({ type: "lovelace/config/save", url_path: dashboardId, config });
  }
});

test("non-admin isolation, permissions and concurrent edits use the live WebSocket", async ({ page }) => {
  const viewerTokens = await login(viewerCredentials);
  const viewer = await connect(viewerTokens);
  try {
    expect((await get(viewer)).documents.every((item) => item.owner === "shared" || !Object.keys(item.entries).length)).toBe(true);
    await expect(viewer.call({ type: "mha_theme_park/put", ...shared, revision: 0, entries: {} })).rejects.toHaveProperty("cause", "unauthorized");
    await expect(viewer.call({ type: "mha_theme_park/enable", revision: 0, enabled: false })).rejects.toHaveProperty("cause", "unauthorized");
    const previous = doc(await get(), personal)?.revision ?? 0;
    const writeAt = (value: string) => socket.call({ type: "mha_theme_park/put", ...personal, revision: previous, entries: { "palette.primary": setting(value) } });
    const results = await Promise.allSettled([writeAt("#aa0033"), writeAt("#33aa00")]);
    expect(results.filter((value) => value.status === "fulfilled")).toHaveLength(1);
    expect(results.find((value): value is PromiseRejectedResult => value.status === "rejected")?.reason.cause).toBe("conflict");
    expect(doc(await get(viewer), personal)?.entries ?? {}).toEqual({});
    await write(personal, { "cards.opacity": setting(0), "title.visible": setting(false) }, viewer);
    expect(doc(await get(viewer), personal)?.entries["title.visible"]?.value).toBe(false);
    expect(doc(await get(), personal)?.entries["title.visible"]).toBeUndefined();
    await expect(socket.call({ type: "mha_theme_park/put", ...personal, revision: previous + 1, entries: { "background.image": setting("javascript:alert(1)") } })).rejects.toHaveProperty("cause", "invalid_format");
    await page.goto(dashboard);
    await waitDashboard(page);
    await page.evaluate((data) => localStorage.setItem("hassTokens", JSON.stringify(data)), viewerTokens);
    await openPanel(page);
    await openTab(page, "Portée");
    await expect.poll(()=>nativeSelect(page,"scope-owner").evaluate((el:any)=>el.options.some((o:any)=>o.value==="shared"))).toBe(false);
  } finally {
    const current = await get(viewer);
    const revisions = Object.fromEntries(current.documents.filter((item) => item.owner === "personal").map((item) => [item.dashboard, item.revision]));
    await viewer.call({ type: "mha_theme_park/reset_all", owner: "personal", revisions });
    viewer.close();
  }
});

test("migrated screen saver protects the first wake gesture and leaves layout native", async ({ page }) => {
  await socket.call({ type: "call_service", domain: "input_boolean", service: "turn_off", target: { entity_id: ["input_boolean.lab_switch", "input_boolean.lab_wake"] } });
  await page.addInitScript((dashboardId) => {
    const key = "mha-theme-park:lab-wall-injected";
    if (sessionStorage.getItem(key)) return;
    window.addEventListener("load", () => {
      const interval = setInterval(() => {
        const hass = (document.querySelector("home-assistant") as HTMLElement & { hass?: { user?: { id: string } } })?.hass;
        const id = hass?.user?.id;
        if (!id) return;
        clearInterval(interval);
        sessionStorage.setItem(key, "yes");
        const item = (value: boolean | string | number | string[]) => ({ value, apply: "dashboards" });
        localStorage.setItem(`mha-theme-park:v1:${id}`, JSON.stringify({ revision: 1, entries: {
          "wall.enabled": item(true), "wall.dashboards": item([dashboardId]), "wall.full": item(true),
          "wall.mode": item("dark"), "wall.dim": item(true), "wall.saver": item(true), "wall.saverDelay": item(5),
          "wall.saverClock": item(true), "wall.wakeSensor": item("binary_sensor.lab_motion"), "wall.subview": item("button"),
        } }));
        window.dispatchEvent(new StorageEvent("storage", { key: `mha-theme-park:v1:${id}` }));
      }, 35);
    });
  }, dashboardId);
  await page.goto(dashboard);
  await waitDashboard(page);
  await expect(page.locator("hui-root .header")).toBeVisible();
  await expect(page.locator("[data-mha-night],[data-mha-wall-controls]")).toHaveCount(0);
  const target = page.getByRole("switch", { name: "Lab switch" });
  const box = await target.boundingBox();
  expect(box).toBeTruthy();
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible({ timeout: 9000 });
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toHaveCount(0);
  await expect(target).not.toBeChecked();
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible({ timeout: 9000 });
  await socket.call({ type: "call_service", domain: "input_boolean", service: "turn_on", target: { entity_id: "input_boolean.lab_wake" } });
  // A retired wake sensor must not dismiss the modal.
  await expect.poll(async()=> (await socket.call<any[]>({type:"get_states"})).find(s=>s.entity_id==="binary_sensor.lab_motion")?.state).toBe("on");
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toHaveCount(0);
  await page.goto("/mha-theme-park/screensaver");
  await expect(page.locator("[data-mha-saver]")).toHaveCount(0);
  await expect(page.locator("mha-theme-park-editor #module-suspension")).toBeVisible();
  await expect(page.locator('mha-theme-park-editor [data-setting="screensaver.wakeSensor"]')).toHaveCount(0);
  await page.goto("/config/dashboard");
  await expect(page.locator("ha-top-app-bar-fixed").first()).toBeVisible();
  await expect(page.getByRole("dialog",{name:"Écran de veille"})).toBeVisible({timeout:9000});
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"Écran de veille"})).toHaveCount(0);
  await page.goto("/mha-theme-park/screensaver");
  const editor=page.locator("mha-theme-park-editor");
  await editor.getByRole("button",{name:"Aperçu de la veille"}).click();
  await expect(page.getByRole("dialog",{name:"Aperçu de la veille"})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"Aperçu de la veille"})).toHaveCount(0);
});

test("native Activity and History keep their own records and navigation", async ({ page }) => {
  await socket.call({ type: "call_service", domain: "input_number", service: "set_value", target: { entity_id: "input_number.lab_temperature" }, service_data: { value: 24 } });
  await socket.call({ type: "call_service", domain: "input_boolean", service: "toggle", target: { entity_id: "input_boolean.lab_switch" } });
  await openPanel(page);
  await expect(tab(page, "Activité")).toHaveCount(0);
  await expect(tab(page, "Historique")).toHaveCount(0);
  await openTab(page, "Global");
  await setSwitch(page.getByRole("switch", { name: "Mise en forme d’Activité" }), true);
  await setSwitch(page.getByRole("switch", { name: "Mise en forme d’Historique" }), true);
  await page.getByRole("button", { name: "Essayer dans Activité" }).click();
  await expect(page).toHaveURL(/\/logbook/);
  const activity = page.locator("ha-panel-logbook");
  const toolbar = activity.locator(".toolbar");
  await expect(toolbar).toHaveCSS("border-top-width", "1px");
  await expect(page.getByRole("button", { name: "Terminer l’essai MHA" })).toBeVisible();
  expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  expect(doc(await get(), personal)?.entries).toEqual({
    "native.activity": setting(true, "frontend"), "native.history": setting(true, "frontend"),
  });

  await page.goto("/logbook?entity_id=input_boolean.lab_switch");
  const entry = activity.locator("ha-logbook-entry .entry.layout-timeline").first();
  await expect(entry).toContainText(/Lab switch/i);
  await expect(entry.locator(".body")).toHaveCSS("border-top-width", "1px");
  await expect(toolbar.locator("ha-date-range-nav")).toBeVisible();
  await expect(activity.locator("ha-filter-pane")).toBeVisible();

  await page.goto("/history?entity_id=sensor.lab_temperature,sensor.lab_humidity,input_boolean.lab_switch");
  const history = page.locator("ha-panel-history");
  const group = history.locator("state-history-charts .entry-container.line").first();
  await expect(group.locator("ha-chart-base")).toBeVisible();
  await expect(history.locator("ha-date-range-nav")).toBeVisible();
  await expect(group).toHaveCSS("border-top-width", "1px");
  await write(personal, {});
  await expect(group).toHaveCSS("border-radius", "0px");
  await expect(group.locator("ha-chart-base")).toBeVisible();
});

test("native task list styling preserves navigation and create actions", async ({ page }) => {
  const entries = await socket.call<{ domain: string; title: string }[]>({ type: "config_entries/get", domain: "local_todo" });
  if (!entries.some((entry) => entry.title === "Lab frame test")) {
    const headers = { Authorization: `Bearer ${tokens.access_token}`, "Content-Type": "application/json" };
    const start = await page.request.post(`${base}/api/config/config_entries/flow`, { headers, data: { handler: "local_todo" } });
    const flow = await start.json() as { flow_id: string };
    const finish = await page.request.post(`${base}/api/config/config_entries/flow/${flow.flow_id}`, {
      headers, data: { todo_list_name: "Lab frame test" },
    });
    expect((await finish.json()).type).toBe("create_entry");
  }
  await write(personal, { "native.todo": setting(true, "frontend") });
  await page.goto("/todo");
  const panel = page.locator("ha-panel-todo");
  const rows = panel.locator("ha-list-base[slot=pane] ha-list-item-button");
  await expect(rows.first()).toBeVisible();
  const selected = panel.locator("ha-list-item-button.selected");
  await expect(selected).toHaveCSS("border-radius", "9999px");
  const pane = panel.locator("ha-two-pane-top-app-bar-fixed .pane");
  await expect(pane).toHaveCSS("border-right-width", "0px");
  await expect(panel.locator("ha-two-pane-top-app-bar-fixed #title")).toHaveCSS("border-right-width", "0px");
  const create = panel.locator('ha-button[slot="pane-footer"]');
  const add = panel.locator("ha-button.fab");
  await expect(create).toBeVisible();
  await expect(add).toBeVisible();
  const buttonStyle = (locator: typeof create) => locator.evaluate((node) => {
    const button = node.shadowRoot?.querySelector(".button");
    const style = button && getComputedStyle(button);
    return style && { height: style.height, color: style.backgroundColor, radius: style.borderRadius };
  });
  await expect.poll(() => buttonStyle(create)).toEqual(await buttonStyle(add));
  const entity = await panel.evaluate((node) => (node as HTMLElement & { _entityId?: string })._entityId);
  expect(entity).toBeTruthy();
  await socket.call({ type: "call_service", domain: "todo", service: "add_item",
    service_data: { entity_id: entity, item: "MHA styling test" } });
  await socket.call({ type: "call_service", domain: "todo", service: "update_item",
    service_data: { entity_id: entity, item: "MHA styling test", status: "completed" } });
  const divider = panel.locator("hui-todo-list-card .divider").first();
  await expect(divider).toBeAttached();
  await expect(divider).toHaveCSS("display", "none");
  if (await rows.count() > 1) {
    const nextName = await rows.nth(1).innerText();
    await rows.nth(1).click();
    await expect(panel.locator("ha-list-item-button.selected")).toContainText(nextName.trim());
  }
  await create.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await socket.call({ type: "call_service", domain: "todo", service: "remove_item",
    service_data: { entity_id: entity, item: "MHA styling test" } });
  await write(personal, {});
  await expect(pane).toHaveCSS("border-right-width", "1px");
  await expect(selected).not.toHaveCSS("border-radius", "9999px");
});

test("floating frame fits native calendar and task panels within the available height", async ({ page }) => {
  for (const [domain, field] of [["local_calendar", "calendar_name"], ["local_todo", "todo_list_name"]] as const) {
    const entries = await socket.call<{ domain: string; title: string }[]>({ type: "config_entries/get", domain });
    if (entries.some((entry) => entry.title === "Lab frame test")) continue;
    const headers = { Authorization: `Bearer ${tokens.access_token}`, "Content-Type": "application/json" };
    const start = await page.request.post(`${base}/api/config/config_entries/flow`, { headers, data: { handler: domain } });
    expect(start.ok()).toBe(true);
    const flow = await start.json() as { flow_id: string };
    const finish = await page.request.post(`${base}/api/config/config_entries/flow/${flow.flow_id}`, {
      headers, data: { [field]: "Lab frame test" },
    });
    expect((await finish.json()).type).toBe("create_entry");
  }
  await write(personal, { "frame.enabled": setting(true, "frontend"), "frame.margin": setting("16px", "frontend") });
  for (const path of ["/calendar", "/todo"]) {
    await page.goto(path);
    const panel = page.locator("ha-two-pane-top-app-bar-fixed");
    await expect(panel).toBeVisible();
    await expect.poll(async () => Math.round(await panel.evaluate((node) => node.getBoundingClientRect().bottom))).toBe(824);
    const footer = panel.locator(".pane .footer");
    await expect(footer).toBeVisible();
    await expect.poll(async () => Math.round(await footer.evaluate((node) => node.getBoundingClientRect().bottom))).toBeLessThanOrEqual(824);
    if (path === "/calendar") {
      const calendar = page.locator("ha-full-calendar");
      await expect(calendar).toBeVisible();
      await expect.poll(async () => Math.round(await calendar.evaluate((node) => node.getBoundingClientRect().bottom))).toBeLessThanOrEqual(824);
    }
    const button = path === "/calendar" ? page.locator('ha-full-calendar ha-button[slot="fab"]') :
      page.locator("ha-panel-todo .fab");
    await expect(button).toBeVisible();
    await expect.poll(async () => Math.round(await button.evaluate((node) => node.getBoundingClientRect().bottom))).toBeLessThanOrEqual(824);
    if (path === "/todo") {
      const content = panel.locator(".main > .content");
      await expect.poll(() => content.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
      const entity = await page.locator("ha-panel-todo").evaluate((node) =>
        (node as HTMLElement & { _entityId?: string })._entityId);
      expect(entity).toBeTruthy();
      for (let index = 0; index < 30; index++) {
        await socket.call({ type: "call_service", domain: "todo", service: "add_item",
          service_data: { entity_id: entity, item: `Frame test ${index}` } });
      }
      await expect.poll(() => content.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeGreaterThan(100);
      await content.evaluate((node) => { node.scrollTop = node.scrollHeight; });
      await expect.poll(() => content.evaluate((node) => node.scrollTop)).toBeGreaterThan(100);
      for (let index = 0; index < 30; index++) {
        await socket.call({ type: "call_service", domain: "todo", service: "remove_item",
          service_data: { entity_id: entity, item: `Frame test ${index}` } });
      }
    }
  }
  await write(personal, {});
  await expect.poll(async () => Math.round(await page.locator("ha-two-pane-top-app-bar-fixed").evaluate((node) => node.getBoundingClientRect().bottom))).toBe(840);
});

test("floating sidebar previews, inherits the theme and restores native desktop navigation", async ({ page }, info) => {
  await openPanel(page);
  await changeTheme(page, "Lab appearance", false);
  await openTab(page, "Sidebar");
  await expand(page, "Barre latérale");
  const floating = page.getByRole("switch", { name: "Barre latérale flottante" });
  const radius = nativeSlider(page,"sidebar.radius");
  const title = page.getByLabel("Titre de la barre latérale", { exact: true });
  const save = page.getByRole("button", { name: "Enregistrer", exact: true });
  const sidebar = page.locator("ha-sidebar");
  const heading = sidebar.locator(".menu > .title");
  const label = "Chez nous <3 🏠";
  await expect(radius).toHaveCount(0);
  await title.fill(label);
  await expect(heading).toHaveText("Home Assistant");
  await floating.focus();
  await page.keyboard.press("Space");
  await expect(floating).toBeChecked();
  await expect(radius).toHaveAttribute("aria-valuenow","22");
  await setVisualSlider(nativeSlider(page,"sidebar.floatingBorderWidth"),2);
  await chooseColor(page,"sidebar.floatingBorder","#123456");
  await chooseNative(page,"sidebar.floatingShadow","soft");
  await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
  await expect(heading).toHaveText(label);
  await expect(sidebar).toHaveCSS("border-radius", "22px");
  await expect(sidebar).toHaveCSS("outline-width", "2px");
  await expect(sidebar).toHaveCSS("outline-color", "rgb(18, 52, 86)");
  await expect(sidebar).not.toHaveCSS("box-shadow", "none");
  await expect.poll(async () => {
    const rect = await sidebar.boundingBox();
    return rect && { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }).toEqual({ x: 8, y: 8, width: 256, height: 824 });
  const header = page.locator("hui-root .header").first();
  await expect.poll(async () => Math.round((await header.boundingBox())?.x ?? -1)).toBe(272);
  await changeTheme(page, "Lab RGB", false);
  await expect(sidebar).not.toHaveCSS("border-radius", "22px");
  await changeTheme(page, "Lab appearance", false);
  await expect(sidebar).toHaveCSS("border-radius", "22px");
  expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
  if (info.project.name === "chromium") await info.attach("Floating sidebar on desktop", { body: await page.screenshot(), contentType: "image/png" });
  const toggle = sidebar.locator(".menu ha-icon-button");
  await toggle.click();
  await expect(sidebar).toHaveCSS("width", "56px");
  await toggle.click();
  await expect(sidebar).toHaveCSS("width", "256px");

  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
  await expand(page, "Barre latérale");
  await expect(heading).toHaveText("Home Assistant");
  await radius.press("Home");
  await chooseColor(page,"sidebar.floatingBorder","transparent");
  await chooseNative(page,"sidebar.floatingShadow","none");
  await save.click();
  await expect(heading).toHaveText(label);
  await expect(sidebar).toHaveCSS("border-radius", "0px");
  await expect(sidebar).toHaveCSS("outline-color", "rgba(0, 0, 0, 0)");
  await expect(sidebar).toHaveCSS("box-shadow", "none");
  await page.reload();
  await openTab(page, "Sidebar");
  await expand(page, "Barre latérale");
  await expect(title).toHaveValue(label);
  await expect(floating).toBeChecked();
  await setSwitch(floating, false);
  await save.click();
  await expect.poll(async () => (await sidebar.boundingBox())?.x).toBe(0);
  await expect(heading).toHaveText(label);
  await expect(sidebar).toHaveCSS("outline-style", "none");
  expect(doc(await get(), personal)?.entries["sidebar.floating"]?.value).toBe(false);
  await page.locator("mha-theme-park-editor section").filter({ has: title })
    .getByRole("button", { name: "Réinitialiser ce groupe", exact: true }).click();
  await save.click();
  await expect(heading).toHaveText("Home Assistant");
  expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
});

test("page headers align with the uncompressed floating sidebar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 840 });
  const sidebar = page.locator("home-assistant-main ha-sidebar");
  const menu = sidebar.locator(".menu");
  const title = menu.locator(".title");
  const toggle = menu.locator("ha-icon-button");
  const targets = [
    [dashboard, "hui-root .header", ".toolbar", "hui-root hui-view-container"],
    ["/config/dashboard", ":is(ha-top-app-bar-fixed,ha-two-pane-top-app-bar-fixed) .top-app-bar:visible", ".row", ":is(ha-top-app-bar-fixed,ha-two-pane-top-app-bar-fixed) .top-app-bar-fixed-adjust:visible"],
    ["/config/repairs", "hass-subpage .toolbar:visible", ".toolbar-content", "hass-subpage .content:visible"],
    ["/config/areas/dashboard", "hass-tabs-subpage .toolbar:visible", ".toolbar-content", "hass-tabs-subpage .container:visible"],
  ] as const;
  const center = (box: { y: number; height: number }) => box.y + box.height / 2;
  const prefs = { "sidebar.floating": setting(true, "frontend"), "header.divider": setting(true) };
  await write(personal, {});
  await page.goto(dashboard);
  await expect(menu).toBeVisible();
  const nativeHeight = (await menu.boundingBox())!.height;
  for (const framed of [false, true]) {
    await write(personal, { ...prefs, "frame.enabled": setting(framed, "frontend"), "frame.margin": setting("16px", "frontend") });
    for (const [path, selector, rowSelector, contentSelector] of targets) {
      await page.goto(path);
      const header = page.locator(selector).first();
      const row = header.locator(rowSelector).first();
      const content = page.locator(contentSelector).first();
      await expect(row).toBeVisible();
      await expect(menu).toBeVisible();
      if ((await sidebar.boundingBox())!.width < 100) await toggle.click();
      await expect(sidebar).toHaveCSS("width", "256px");
      await expect.poll(async () => {
        const a = (await menu.boundingBox())!, b = (await row.boundingBox())!, h = (await header.boundingBox())!;
        return Math.max(Math.abs(a.height - nativeHeight), Math.abs(a.y + a.height - b.y - b.height),
          Math.abs(b.y - h.y - 8));
      }).toBeLessThanOrEqual(1);
      await expect.poll(async () => Math.abs(center((await title.boundingBox())!) - center((await row.boundingBox())!))).toBeLessThanOrEqual(1.5);
      await expect.poll(async () => Math.abs(center((await toggle.boundingBox())!) - center((await row.boundingBox())!))).toBeLessThanOrEqual(1.5);
      await expect.poll(async () => {
        const h = (await header.boundingBox())!;
        const top = await content.evaluate((node, isDashboard) =>
          node.getBoundingClientRect().top + (isDashboard ? parseFloat(getComputedStyle(node).paddingTop) : 0), path === dashboard);
        return top - h.y - h.height;
      }).toBeGreaterThanOrEqual(-1);
      await toggle.click();
      await expect(sidebar).toHaveCSS("width", "56px");
      await expect.poll(async () => {
        const a = (await menu.boundingBox())!, b = (await row.boundingBox())!;
        return Math.max(Math.abs(a.height - nativeHeight), Math.abs(a.y + a.height - b.y - b.height),
          Math.abs(center((await toggle.boundingBox())!) - center(b)));
      }).toBeLessThanOrEqual(1.5);
      await toggle.click();
      await expect(sidebar).toHaveCSS("width", "256px");
    }
  }
  await write(personal, {});
  await page.goto(dashboard);
  await expect.poll(async () => {
    const h = (await page.locator("hui-root .header").first().boundingBox())!;
    const r = (await page.locator("hui-root .header .toolbar").first().boundingBox())!;
    return Math.max(Math.abs(h.height - nativeHeight), Math.abs(r.y - h.y), Math.abs((await menu.boundingBox())!.height - nativeHeight));
  }).toBeLessThanOrEqual(1);
});

test("floating sidebar keeps native and dashboard headers on the same surface", async ({ page }, info) => {
  const floating = { "sidebar.floating": setting(true, "frontend"), "frame.enabled": setting(true) };
  const nativeHeader = page.locator(":is(ha-top-app-bar-fixed,ha-two-pane-top-app-bar-fixed) .top-app-bar:visible").first();
  const dashboardHeader = page.locator("hui-root .header").first();
  const sidebar = page.locator("home-assistant-main ha-sidebar");
  const pageColor = "rgb(226, 232, 241)";
  const themeHeaderColor = "rgb(67, 46, 87)";
  const settingsHeaderColor = "rgb(120, 84, 58)";
  await page.goto(dashboard);
  await waitDashboard(page);
  await changeTheme(page, "Lab floating header", false);
  const navigate = (path: string) => page.evaluate((target) => {
    history.pushState(null, "", target);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }, path);
  try {
    await expect(dashboardHeader).toHaveCSS("background-color", themeHeaderColor);
    await write(personal, floating);
    await expect(dashboardHeader).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect.poll(() => dashboardHeader.evaluate(node => getComputedStyle(node,"::before").backgroundColor)).toBe(pageColor);
    await expect(dashboardHeader).toHaveCSS("color", "rgb(32, 44, 70)");
    await expect.poll(async () => {
      const edge = (await sidebar.boundingBox())!;
      return Math.round((await dashboardHeader.boundingBox())!.x - edge.x - edge.width);
    }).toBe(8);
    const desktopLeft = (await dashboardHeader.boundingBox())!.x;
    const firstNativeFrame = page.evaluate(() => new Promise<string>((resolve, reject) => {
      const deadline = performance.now() + 10_000;
      const sample = () => {
        const main = document.querySelector("home-assistant")?.shadowRoot?.querySelector("home-assistant-main");
        const panel = main?.shadowRoot?.querySelector("partial-panel-resolver");
        const findHeader = (node: Element | ShadowRoot): Element | undefined => {
          const header = node.querySelector(".top-app-bar");
          if (header?.getBoundingClientRect().width) return header;
          for (const child of node.querySelectorAll("*")) {
            if (!child.shadowRoot) continue;
            const nested = findHeader(child.shadowRoot);
            if (nested) return nested;
          }
          return undefined;
        };
        const header = panel && findHeader(panel);
        if (header) resolve(getComputedStyle(header).backgroundColor);
        else if (performance.now() > deadline) reject(new Error("Native header did not render"));
        else requestAnimationFrame(sample);
      };
      history.pushState(null, "", "/config/dashboard");
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      requestAnimationFrame(sample);
    }));
    expect(await firstNativeFrame).toBe(pageColor);
    await expect.poll(() => cssVar(page, "--primary-background-color")).toBe("#e2e8f1");
    await expect(nativeHeader).toHaveCSS("background-color", pageColor);
    await expect(nativeHeader).toHaveCSS("color", "rgb(32, 44, 70)");
    await expect.poll(async () => Math.abs((await nativeHeader.boundingBox())!.x - desktopLeft)).toBeLessThan(2);
    await info.attach("Native header and sidebar", { body: await page.screenshot({ animations: "disabled", scale: "css" }), contentType: "image/png" });

    for (const width of [1440, 1024, 768, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const actions = nativeHeader.getByRole("toolbar");
      await expect(actions).toBeVisible();
      await expect.poll(async () => {
        const box = (await actions.boundingBox())!;
        return box.x + box.width;
      }).toBeLessThanOrEqual(width);
      await expect(nativeHeader).toHaveCSS("background-color", width <= 870 ? settingsHeaderColor : pageColor);
      await page.keyboard.press("Tab");
    }
    await page.setViewportSize({ width: 1280, height: 840 });
    await navigate("/config/repairs");
    await expect(page.locator("hass-subpage .toolbar:visible").first()).toHaveCSS("background-color", pageColor);
    await navigate("/config/areas/dashboard");
    await expect(page.locator("hass-tabs-subpage .toolbar:visible").first()).toHaveCSS("background-color", pageColor);
    await navigate(dashboard);
    await write(personal, { ...floating, "header.color": setting("#112233") });
    await expect.poll(() => dashboardHeader.evaluate((node) =>
      getComputedStyle(node, "::before").backgroundColor)).toBe("rgb(17, 34, 51)");
    await expect.poll(() => dashboardHeader.evaluate((node) =>
      getComputedStyle(node, "::after").content)).toBe("none");
    await expect(dashboardHeader).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect.poll(() => dashboardHeader.evaluate((node) => {
      const band = getComputedStyle(node, "::before");
      return [band.left, band.right, band.top];
    })).toEqual(["14px", "14px", "14px"]);
    await info.attach("Custom dashboard header and sidebar", { body: await page.screenshot({ animations: "disabled", scale: "css" }), contentType: "image/png" });
    await write(personal, { ...floating, "header.color": setting("#ffe4ba") });
    await expect(dashboardHeader).toHaveCSS("color", "rgb(0, 0, 0)");
    await write(personal, { ...floating, "header.sameAsPage": setting(true), "header.color": setting("#112233") });
    await expect(dashboardHeader).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect.poll(() => dashboardHeader.evaluate(node => getComputedStyle(node,"::before").backgroundColor)).toBe(pageColor);
    await write(personal, {});
    await expect(dashboardHeader).toHaveCSS("background-color", themeHeaderColor);
    await navigate("/config/dashboard");
    await expect(nativeHeader).toHaveCSS("background-color", settingsHeaderColor);
  } finally {
    await reset();
    await changeTheme(page, "default", false);
  }
});

test("global header appearance is identical across dashboards and native pages", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto(dashboard);
  await waitDashboard(page);
  await changeTheme(page, "Lab floating header", false);
  const navigate = (path: string) => page.evaluate((target) => {
    history.pushState(null, "", target);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }, path);
  const targets = [
    [dashboard, "hui-root .header"],
    ["/config/dashboard", ":is(ha-top-app-bar-fixed,ha-two-pane-top-app-bar-fixed) .top-app-bar:visible"],
    ["/config/repairs", "hass-subpage .toolbar:visible"],
    ["/config/areas/dashboard", "hass-tabs-subpage .toolbar:visible"],
  ] as const;
  const extension = page.locator("home-assistant-main [data-mha-native-header-band]");
  const base = {
    "sidebar.floating": setting(true, "frontend"), "frame.margin": setting("16px", "frontend"),
    "frame.radius": setting("20px", "frontend"),
  };
  try {
    for (const framed of [false, true]) {
      const prefs = { ...base, "frame.enabled": setting(framed, "frontend") };
      await write(personal, { ...prefs, "header.sameAsPage": setting(false), "header.color": setting("#112233"),
        "header.opacity": setting(100), "header.blur": setting("8px"),
        "header.shadow": setting("soft"), "header.divider": setting(true), "header.border": setting("#aabbcc") });
      const margin = framed ? "16px" : "0px";
      for (const [path, selector] of targets) {
        await navigate(path);
        const header = page.locator(selector).first();
        await expect(header).toBeVisible();
        const isDashboard = path === dashboard;
        if (!isDashboard) await expect(extension).toBeVisible();
        else await expect(extension).toHaveCount(0);
        const pseudo = (property: string) => (isDashboard ? header : extension).evaluate((node, args) =>
          getComputedStyle(node, args.part).getPropertyValue(args.property), { part: isDashboard ? "::before" : null, property });
        await expect.poll(() => pseudo("background-color")).toBe("rgb(17, 34, 51)");
        await expect.poll(() => pseudo("backdrop-filter")).toBe("blur(8px)");
        await expect.poll(() => pseudo("border-bottom-color")).toBe("rgb(170, 187, 204)");
        await expect.poll(() => pseudo("box-shadow")).not.toBe("none");
        for (const edge of isDashboard ? ["left", "right", "top"] : ["left", "top"]) await expect.poll(() => pseudo(edge)).toBe(margin);
        if (!isDashboard) {
          await expect(header).toHaveCSS("background-color", "rgb(17, 34, 51)");
          await expect.poll(async () => {
            const a = (await extension.boundingBox())!, b = (await header.boundingBox())!;
            return Math.max(Math.abs(a.x + a.width - b.x), Math.abs(a.y - b.y), Math.abs(a.height - b.height));
          }).toBeLessThanOrEqual(1);
        }
        await expect.poll(() => pseudo("border-top-left-radius")).toBe(framed ? "20px" : "0px");
        await expect.poll(() => header.evaluate(node => getComputedStyle(node, "::after").content)).toBe("none");
        const bandHeight = parseFloat(await pseudo("height"));
        await expect.poll(async () => {
          const png = PNG.sync.read(await page.screenshot({ animations: "disabled", scale: "css" }));
          const inset = framed ? 16 : 0;
          const y = inset + Math.floor(bandHeight / 2);
          const box = (await header.boundingBox())!;
          return [inset + 3, Math.floor(box.x - 3), Math.ceil(box.x + 3), png.width - inset - 4].every(x => {
            const offset = (y * png.width + x) * 4;
            const [r, g, b] = png.data.subarray(offset, offset + 3);
            return Math.abs((r ?? 255) - 17) < 10 && Math.abs((g ?? 255) - 34) < 10 && Math.abs((b ?? 255) - 51) < 10;
          });
        }).toBe(true);
        await info.attach(`Global header ${path} framed=${framed}`, {
          body: await page.screenshot({ animations: "disabled", scale: "css" }), contentType: "image/png",
        });
      }
      // Inherited means the active theme, not a native panel's local sidebar token.
      await write(personal, { ...prefs, "header.sameAsPage": setting(false) });
      for (const [path, selector] of targets) {
        await navigate(path);
        if (path === dashboard) await expect.poll(() => page.locator(selector).first().evaluate(node =>
          getComputedStyle(node, "::before").backgroundColor)).toBe("rgb(67, 46, 87)");
        else await expect(extension).toHaveCSS("background-color", "rgb(67, 46, 87)");
      }
      await write(personal, { ...prefs, "header.sameAsPage": setting(true) });
      for (const [path, selector] of targets) {
        await navigate(path);
        const header = page.locator(selector).first();
        await expect(header).toHaveCSS("background-color", path === dashboard ? "rgba(0, 0, 0, 0)" : "rgb(226, 232, 241)");
        if (path === dashboard) {
          await expect.poll(() => header.evaluate(node => getComputedStyle(node, "::before").backgroundColor)).toBe("rgb(226, 232, 241)");
          await expect.poll(() => header.evaluate(node => getComputedStyle(node, "::before").borderBottomWidth)).toBe("2px");
        } else {
          await expect(extension).toHaveCSS("background-color", "rgb(226, 232, 241)");
          await expect(extension).toHaveCSS("border-bottom-width", "2px");
          await expect.poll(async () => {
            const box = (await extension.boundingBox())!;
            const png = PNG.sync.read(await page.screenshot({ animations: "disabled", scale: "css" }));
            const y = Math.floor(box.y + box.height - 1), x = Math.floor(box.x + 3);
            const offset = (y * png.width + x) * 4;
            const [r,g,b] = png.data.subarray(offset, offset + 3);
            return Math.abs((r ?? 255) - 18) < 10 && Math.abs((g ?? 255) - 52) < 10 && Math.abs((b ?? 255) - 86) < 10;
          }).toBe(true);
        }
      }
    }
    await write(personal, { "sidebar.floating": setting(false, "frontend"), "header.color": setting("#112233") });
    await navigate("/config/dashboard");
    await expect(extension).toHaveCount(0);
  } finally {
    await reset();
    await changeTheme(page, "default", false);
  }
});

test("native dashboard backgrounds adapt the floating header and its frame per view", async ({ page }, info) => {
  await page.route(/\/local\/mha-lab-(light|dark)\.svg$/, (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${route.request().url().includes("light") ? "white" : "black"}"/></svg>`,
  }));
  const floating = { "sidebar.floating": setting(true, "frontend") };
  await write(personal, { ...floating, "header.sameAsPage": setting(true), "header.color": setting("#123456"), "header.opacity": setting(0) });
  await page.goto("/lab-alt/light-bg");
  const header = page.locator("hui-root .header").first();
  const pseudo = (part: string, property: string) => header.evaluate((node, args) =>
    getComputedStyle(node, args.part).getPropertyValue(args.property), { part, property });
  await expect(header).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect.poll(() => pseudo("::after", "content")).toBe("none");
  await page.getByRole("tab", { name: "Dark background" }).click();
  await expect(header).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect.poll(() => pseudo("::before", "background-color")).toBe("rgba(0, 0, 0, 0)");
  await write(personal, { ...floating, "header.sameAsPage": setting(false), "header.color": setting("#123456") });
  await expect.poll(() => pseudo("::before", "background-color")).toBe("rgb(18, 52, 86)");
  await expect.poll(() => pseudo("::before", "left")).toBe("0px");
  await expect.poll(() => pseudo("::before", "right")).toBe("0px");
  await expect.poll(() => pseudo("::after", "content")).toBe("none");
  await expect.poll(() => pseudo("::before", "pointer-events")).toBe("none");
  await info.attach("Continuous header on dark native background", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await write(personal, { ...floating, "header.sameAsPage": setting(true), "header.opacity": setting(0) });
  await page.getByRole("tab", { name: "Secondary lab" }).click();
  await expect.poll(() => pseudo("::after", "content")).toBe("none");
  await page.getByRole("tab", { name: "Light background" }).click();
  await expect(header).toHaveCSS("color", "rgb(0, 0, 0)");
});

test("floating sidebar header extends across the window without a thin frame", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 840 });
  const front = (value: Entry["value"]) => setting(value, "frontend");
  const preferences = {
    "sidebar.floating": front(true), "sidebar.radius": front("24px"),
    "header.sameAsPage": setting(false), "header.color": setting("#112233"),
    "header.opacity": setting(100), "header.blur": setting("0px"),
    "background.kind": setting("solid"), "background.color": setting("#ffffff"),
    "frame.border": setting("#112233"), "frame.margin": front("16px"), "frame.radius": front("16px"),
  };
  await write(personal, { ...preferences, "frame.enabled": front(false) });
  await page.goto(dashboard);
  await waitDashboard(page);
  const header = page.locator("hui-root .header").first();
  const pseudo = (part: string, property: string) => header.evaluate((node, args) =>
    getComputedStyle(node, args.part).getPropertyValue(args.property), { part, property });
  for (const floating of [false, true]) {
    await write(personal, { ...preferences, "frame.enabled": front(floating) });
    const margin = floating ? 16 : 0;
    for (const edge of ["top", "right", "left"]) {
      await expect.poll(() => pseudo("::before", edge)).toBe(`${margin}px`);
    }
    await expect.poll(() => pseudo("::after", "content")).toBe("none");
    await expect.poll(() => pseudo("::before", "background-color")).toBe("rgb(17, 34, 51)");
    await expect.poll(() => pseudo("::before", "pointer-events")).toBe("none");
    await expect.poll(() => pseudo("::before", "border-top-left-radius")).toBe(`${margin}px`);
    await expect.poll(() => pseudo("::before", "border-top-right-radius")).toBe(`${margin}px`);
    await expect.poll(() => pseudo("::before", "border-bottom-left-radius")).toBe("0px");
    await expect.poll(() => pseudo("::before", "border-bottom-right-radius")).toBe("0px");
    await expect.poll(async () => {
      const height = parseFloat(await pseudo("::before", "height"));
      return Math.abs(height - (await header.boundingBox())!.height);
    }).toBeLessThanOrEqual(1);
    await expect.poll(async () => {
      const png = PNG.sync.read(await page.screenshot({ animations: "disabled", scale: "css" }));
      const left = margin + 3;
      const right = png.width - 1 - left;
      const pixel = (x: number, y: number) => {
        const i = (y * png.width + x) * 4;
        return [...png.data.subarray(i, i + 3)];
      };
      const top = margin + 28;
      const below = png.height - margin - 30;
      return [left, right].every(x =>
        Math.max(...pixel(x, top)) < 80 && Math.min(...pixel(x, below)) > 180);
    }).toBe(true);
    await info.attach(`Full-width header - floating frame ${floating}`, {
      body: await page.screenshot({ animations: "disabled", scale: "css" }), contentType: "image/png",
    });
  }
});

test("floating sidebar preserves the native mobile drawer and works with the floating frame", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const front = (value: Entry["value"]) => setting(value, "frontend");
  const preferences = {
    "sidebar.floating": front(true), "sidebar.title": front("Maison"),
    "sidebar.radius": front("18px"), "sidebar.floatingBorderWidth": front("0px"),
    "sidebar.floatingShadow": front("lifted"),
    "frame.enabled": front(true), "frame.margin": front("16px"),
  };
  await write(personal, preferences);
  await page.goto(dashboard);
  await waitDashboard(page);
  const sidebar = page.locator("ha-sidebar");
  const drawer = page.locator("ha-drawer wa-drawer dialog");
  const menu = page.locator("hui-root .toolbar ha-menu-button");
  await expect(drawer).toBeHidden();
  await menu.click();
  await expect(drawer).toBeVisible();
  await expect(sidebar.locator(".menu > .title")).toHaveText("Maison");
  await expect(drawer).toHaveCSS("border-radius", "18px");
  await expect(drawer).not.toHaveCSS("box-shadow", "none");
  await expect(sidebar).toHaveCSS("outline-width", "0px");
  await expect.poll(async () => {
    const rect = await drawer.boundingBox();
    return rect && [rect.x, rect.y, rect.width, rect.height].map(Math.round);
  }).toEqual([8, 8, 256, 828]);
  if (info.project.name === "chromium") await info.attach("Floating sidebar on mobile", { body: await page.screenshot(), contentType: "image/png" });
  await page.mouse.click(370, 400);
  await expect(drawer).toBeHidden();
  await menu.click();
  await sidebar.locator("#sidebar-panel-lab-alt").click();
  await expect(page).toHaveURL(/\/lab-alt/);
  await expect(drawer).toBeHidden();
  await page.goto(dashboard);
  await waitDashboard(page);
  await menu.click();
  await expect(drawer).toBeVisible();
  await write(personal, { "frame.enabled": front(true), "frame.margin": front("16px") });
  await expect(drawer).toHaveCSS("border-radius", "0px");
  await expect(sidebar.locator(".menu > .title")).toHaveText("Home Assistant");
  await expect.poll(async () => Math.round((await drawer.boundingBox())?.x ?? -1)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("mobile keeps header styling without either frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await write(personal, { "sidebar.floating": setting(true, "frontend"), "frame.enabled": setting(true, "frontend"),
    "frame.margin": setting("16px", "frontend"), "header.sameAsPage": setting(false),
    "header.color": setting("#123456"), "header.opacity": setting(50), "header.blur": setting("8px") });
  await page.goto(dashboard);
  await waitDashboard(page);
  const header = page.locator("hui-root .header").first();
  const drawer = page.locator("home-assistant-main ha-drawer").first();
  await expect(drawer).toHaveCSS("margin-left", "0px");
  await expect(header).toHaveCSS("backdrop-filter", "blur(8px)");
  await expect(header).toHaveCSS("background-color", /color\(srgb 0\.070588\d* 0\.203922 0\.337255 \/ 0\.5\)/);
  await expect.poll(() => header.evaluate((node) => getComputedStyle(node, "::after").content)).toBe("none");
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect.poll(() => header.evaluate((node) => getComputedStyle(node, "::before").backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await expect.poll(() => header.evaluate((node) => getComputedStyle(node, "::after").content)).toBe("none");
});

test("Android phone keeps both frames disabled at a wide viewport", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 600 });
  await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", {
    value: "Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36",
  }));
  await write(personal, { "sidebar.floating": setting(true, "frontend"), "frame.enabled": setting(true, "frontend"),
    "header.sameAsPage": setting(false), "header.color": setting("#123456"), "header.blur": setting("8px") });
  await page.goto(dashboard);
  await waitDashboard(page);
  const header = page.locator("hui-root .header").first();
  await expect(page.locator("home-assistant-main ha-drawer").first()).toHaveCSS("margin-left", "0px");
  await expect(header).toHaveCSS("background-color", "rgb(18, 52, 86)");
  await expect(header).toHaveCSS("backdrop-filter", "blur(8px)");
  await expect.poll(() => header.evaluate((node) => getComputedStyle(node, "::after").content)).toBe("none");
});

test("floating frame, sidebar corners, action menu and dialog backdrop work on native dashboards", async ({ page }) => {
  const preferences = {
    "frame.enabled": setting(true), "frame.margin": setting("16px"), "frame.radius": setting("27px"),
    "shape.buttons": setting("19px"), "header.actions": setting(true), "dialog.blur": setting("12px", "frontend"),
    "dialog.surfaceBlur": setting("8px", "frontend"), "dialog.surfaceColor": setting("#448899", "frontend"),
    "dialog.surfaceOpacity": setting(50, "frontend"),
  };
  await write(personal, preferences);
  await page.goto(dashboard);
  await waitDashboard(page);
  const sidebar = page.locator("ha-sidebar ha-list-item-button.selected").first();
  await expect(sidebar).toHaveCSS("border-radius", "19px");
  await expect.poll(() => sidebar.evaluate((node) => getComputedStyle(node, "::before").borderRadius)).toBe("19px");
  const header = page.locator("hui-root .header").first();
  const drawer = page.locator("home-assistant-main ha-drawer").first();
  await expect(drawer).toHaveCSS("margin-left", "16px");
  await expect(header).toHaveCSS("top", "16px");
  const trigger = page.getByRole("button", { name: "Actions du dashboard" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const edit = page.getByRole("menuitem", { name: /edit dashboard/i });
  await expect(edit).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(edit).toBeHidden();
  await trigger.click();
  await edit.click();
  await expect(page.locator("hui-root .toolbar ha-button.exit-edit-mode")).toBeVisible();
  await expect(trigger).toHaveCount(0);

  await page.goto(dashboard);
  await page.locator("hui-gauge-card ha-card").first().click();
  const dialog = page.locator("ha-more-info-dialog ha-dialog wa-dialog dialog");
  const blur = () => dialog.evaluate((node) => getComputedStyle(node, "::backdrop").backdropFilter);
  await expect(dialog).toBeVisible();
  await expect.poll(blur).toBe("brightness(0.68) blur(12px)");
  await expect(dialog).toHaveCSS("backdrop-filter", "blur(12px) blur(8px)");
  await expect(dialog).toHaveCSS("background-color", "color(srgb 0.266667 0.533333 0.6 / 0.5)");
  await write(personal, { "palette.card": setting("#667788"), "dialog.surfaceOpacity": setting(50, "frontend") });
  await expect(dialog).toHaveCSS("background-color", "color(srgb 0.4 0.466667 0.533333 / 0.5)");
  await write(personal, { "palette.card": setting("#667788"), "cards.color": setting("#224466") });
  await expect(dialog).toHaveCSS("background-color", "rgb(34, 68, 102)");
  await write(personal, { ...preferences, "shape.buttons": setting("0px"), "dialog.blur": setting("0px", "frontend") });
  await expect.poll(blur).toBe("brightness(0.68) blur(0px)");
  await expect(sidebar).toHaveCSS("border-radius", "0px");
  await expect.poll(() => sidebar.evaluate((node) => getComputedStyle(node, "::before").borderRadius)).toBe("0px");

  await page.goto("/home");
  const homeHeader = page.locator("ha-panel-home hui-root .header").first();
  await expect(homeHeader).toHaveCSS("top", "16px");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(homeHeader).toBeVisible();
  // The current desktop-only frame policy deliberately excludes narrow clients.
  await expect.poll(async () => Math.round((await homeHeader.boundingBox())?.x ?? -1)).toBe(0);
  await expect.poll(async () => Math.round((await homeHeader.boundingBox())?.width ?? -1)).toBe(390);
  for (const path of ["/config", "/logbook", "/history", "/mha-theme-park"]) {
    await page.goto(path);
    await expect.poll(async () => Math.round((await drawer.boundingBox())?.x ?? -1)).toBe(0);
  }
  await write(personal, {});
  await expect(drawer).toHaveCSS("margin-left", "0px");
  await page.goto("/home");
  await expect(homeHeader).toHaveCSS("top", "0px");
  await expect.poll(async () => (await shadowCounts(page)).mha).toBe(0);
});

test("returns to idle observer and stylesheet counts after repeated application", async ({ page }, info) => {
  await page.addInitScript(() => {
    const methods = window.MutationObserver.prototype;
    const observe = methods.observe;
    const disconnect = methods.disconnect;
    const seen = new WeakSet<MutationObserver>();
    const counters = { active: 0, peak: 0 };
    Object.defineProperty(window, "mhaLabObservers", { value: counters });
    methods.observe = function (target: Node, options?: MutationObserverInit) {
      observe.call(this, target, options);
      if (!seen.has(this) && new Error().stack?.includes("/mha_theme_park/")) {
        seen.add(this);
        counters.active++;
        counters.peak = Math.max(counters.active, counters.peak);
      }
    };
    methods.disconnect = function () {
      disconnect.call(this);
      if (seen.delete(this)) counters.active--;
    };
  });
  await page.goto(dashboard);
  await waitDashboard(page);
  await page.waitForFunction(() => !!customElements.get("mha-theme-park-panel"));
  const counts = () => page.evaluate(() => ({ ...(window as unknown as { mhaLabObservers: { active: number; peak: number } }).mhaLabObservers }));
  const idle = await counts();
  expect(idle.active).toBe(1);
  const measurements: number[] = [];
  for (let i = 0; i < 4; i++) {
    const start = performance.now();
    await write(personal, { "cards.opacity": setting(i * 12), "cards.blur": setting("3px") });
      measurements.push(Math.round(performance.now() - start));
    await write(personal, {});

    await expect.poll(async () => (await shadowCounts(page)).mha).toBe(0);
    await expect.poll(async () => (await counts()).active).toBe(idle.active);
  }
  expect((await counts()).peak).toBeGreaterThan(idle.active);
  await info.attach("Observer and application measurements", { contentType: "application/json",
    body: JSON.stringify({ idle: idle.active, peak: (await counts()).peak, endToEndWithPlaywrightPollingMs: measurements }) });
});


test("touch wakes the screen saver without operating the underlying switch", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Touch emulation uses Chromium");
  const context = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await authenticate(page);
    await socket.call({ type: "call_service", domain: "input_boolean", service: "turn_off", target: { entity_id: "input_boolean.lab_switch" } });
    await page.goto(dashboard);
    await waitDashboard(page);
    await page.evaluate(() => {
      const app = document.querySelector("home-assistant") as HTMLElement & { hass?: { user?: { id: string } } };
      const key = `mha-theme-park:v1:${app?.hass?.user?.id}`;
      localStorage.setItem(key, JSON.stringify({ revision: 1, entries: {
        "wall.enabled": { value: true, apply: "dashboards" },
        "wall.saver": { value: true, apply: "dashboards" },
        "wall.saverDelay": { value: 5, apply: "dashboards" },
      } }));
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    const target = page.getByRole("switch", { name: "Lab switch" });
    await target.scrollIntoViewIfNeeded();
    const bounds = await target.boundingBox();
    expect(bounds).toBeTruthy();
    await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible({ timeout: 9000 });
    const x = bounds!.x + bounds!.width / 2, y = bounds!.y + bounds!.height / 2;
    await page.touchscreen.tap(x, y);
    await expect(page.getByRole("dialog", { name: "Écran de veille" })).toHaveCount(0);
    await expect(target).not.toBeChecked();
    await page.touchscreen.tap(x, y);
    await expect(target).toBeChecked();
    await page.goto("/mha-theme-park");
    await openTab(page, "Écran de veille");
    const deviceToggle = page.locator("mha-theme-park-editor #module-suspension");
    await expect.poll(()=>deviceToggle.evaluate((e:any)=>e.checked)).toBe(true);
    await deviceToggle.click();
    await expect(page.locator("mha-theme-park-editor .module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await page.reload();
    await openTab(page, "Écran de veille");
    await expect.poll(()=>deviceToggle.evaluate((e:any)=>e.checked)).toBe(false);
  } finally { await context.close(); }
});
