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
const dashboard = "/lovelace/main";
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

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Sections de MHA Theme Park" }).getByRole("button", { name, exact: true });
const cssVar = (page: Page, key: string) => page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), key);
const changeTheme = (page: Page, theme: string, dark: boolean) => page.locator("home-assistant").evaluate((element, detail) => {
  element.dispatchEvent(new CustomEvent("settheme", { detail, bubbles: true, composed: true }));
}, { theme, dark });

async function waitDashboard(page: Page): Promise<void> {
  await expect(page.getByText("Lab controls", { exact: true })).toBeVisible();
}

async function openPanel(page: Page): Promise<void> {
  await page.goto("/mha-theme-park");
  await expect(page.getByRole("heading", { name: "MHA Theme Park" })).toBeVisible();
  await expect(tab(page, "Apparence")).toBeVisible();
}

async function expand(page: Page, name: string): Promise<void> {
  const summary = page.locator("mha-theme-park-editor summary").getByText(name, { exact: true });
  await expect(summary).toBeVisible();
  if (!(await summary.evaluate((element) => element.closest("details")?.open))) await summary.click();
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
  const config = await socket.call<{ title: string }>({ type: "lovelace/config", url_path: "lovelace" })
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
  await tab(page, "Diagnostics").click();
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
  const primary = page.getByLabel("Couleur primaire", { exact: true });
  const accent = page.getByLabel("Couleur d’accent", { exact: true });
  try {
    await expect(primary).toHaveAttribute("placeholder", "#cba6f7");
    await expect(accent).toHaveAttribute("placeholder", "#f5c2e7");
    await expect(page.getByLabel("Sélecteur · Couleur primaire", { exact: true })).toHaveValue("#cba6f7");
    await expect(page.getByLabel("Sélecteur · Couleur d’accent", { exact: true })).toHaveValue("#f5c2e7");
    await expect(primary).toHaveValue("");
    await expect(accent).toHaveValue("");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await changeTheme(page, "Lab modes", false);
    await expect(primary).toHaveAttribute("placeholder", "#006b56");
    await expect(page.getByLabel("Sélecteur · Couleur primaire", { exact: true })).toHaveValue("#006b56");
  } finally {
    await changeTheme(page, "default", false);
  }
});

test("editor displays native appearance and preserves inherited zero and false values", async ({ page }) => {
  await openPanel(page);
  await changeTheme(page, "Lab appearance", false);
  try {
    await expand(page, "Rayons individuels");
    await expect(page.getByLabel("Rayon des cartes", { exact: true })).toHaveAttribute("placeholder", "22");
    await expect(page.getByLabel("Rayon des champs", { exact: true })).toHaveAttribute("placeholder", "9");
    await expand(page, "Cartes");
    const opacity = page.getByLabel("Opacité du fond des cartes", { exact: true });
    const blur = page.getByLabel("Flou derrière les cartes", { exact: true });
    await expect(opacity).toHaveAttribute("placeholder", "50");
    await expect(blur).toHaveAttribute("placeholder", "6");
    await expect(page.getByLabel("Largeur de bordure des cartes", { exact: true })).toHaveAttribute("placeholder", "3");
    await expect(page.getByLabel("Couleur de bordure des cartes", { exact: true })).toHaveAttribute("placeholder", "#abcdef");
    await expect(page.getByLabel("Ombre des cartes", { exact: true }).locator("option:checked")).toContainText("4px 12px");
    await expect(opacity).toHaveValue("");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await write(shared, { "cards.opacity": setting(0), "cards.blur": setting("0px"),
      "cards.color": setting("transparent"), "shape.cards": setting("0px"), "header.divider": setting(false) });
    await expect(opacity).toHaveAttribute("placeholder", "0");
    await expect(blur).toHaveAttribute("placeholder", "0");
    await expect(page.getByLabel("Fond des cartes", { exact: true })).toHaveAttribute("placeholder", "#00000000");
    await expect(page.getByLabel("Rayon des cartes", { exact: true })).toHaveAttribute("placeholder", "0");
    await opacity.fill("75");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await page.getByRole("button", { name: "Réinitialiser · Opacité du fond des cartes", exact: true }).click();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(opacity).toHaveAttribute("placeholder", "0");
    expect(doc(await get(), personal)?.entries ?? {}).toEqual({});
    await tab(page, "Interface").click();
    await expect(page.getByLabel("Flou derrière les dialogues", { exact: true })).toHaveValue("11");
    await expect(page.getByLabel("Flou de la surface du dialogue", { exact: true })).toHaveValue("4");
    await expect(page.getByLabel("Opacité de la surface du dialogue", { exact: true })).toHaveAttribute("placeholder", "0");
    await expand(page, "En-tête");
    await expect(page.getByLabel("Séparateur d’en-tête", { exact: true })).not.toBeChecked();
    await expect(page.getByLabel("Flou derrière l’en-tête", { exact: true })).toHaveAttribute("placeholder", "3");
    await expect(page.getByLabel("Ombre de l’en-tête", { exact: true }).locator("option:checked")).toContainText("2px 8px");
    await write(shared, {});
    await expect(page.getByLabel("Opacité de la surface du dialogue", { exact: true })).toHaveAttribute("placeholder", "40");
    await expect(page.getByLabel("Séparateur d’en-tête", { exact: true })).toBeChecked();
  } finally {
    await reset();
    await changeTheme(page, "default", false);
  }
});

test("editor previews, cancels, saves, reloads and resets with accessible controls", async ({ page }, info) => {
  await openPanel(page);
  await expect(page.getByRole("button", { name: "Brume" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Doux" })).toBeVisible();
  await expand(page, "Couleurs individuelles");
  const input = page.getByLabel("Couleur primaire", { exact: true });
  await input.fill("#44aabb");
  await expect(page.getByText("Modifications non enregistrées")).toBeVisible();
  await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#44aabb");
  expect(doc(await get(), personal)?.entries).toEqual({});
  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
  await expand(page, "Couleurs individuelles");
  await expect(input).toHaveValue("#44aabb");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(input).toHaveValue("");
  await input.fill("#884422");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  await page.reload();
  await expand(page, "Couleurs individuelles");
  await expect(input).toHaveValue("#884422");
  const individualScope = page.getByLabel("Portée · Couleur primaire", { exact: true });
  await individualScope.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Application · Couleur primaire", { exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Réinitialiser · Couleur primaire" }).click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(input).toHaveValue("");
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    const editor = page.locator("mha-theme-park-editor");
    await expect.poll(() => editor.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(2);
    if (width === 320 || width === 1440) await info.attach(`Editor ${width}px`, { body: await page.screenshot(), contentType: "image/png" });
  }
  const report = await new AxeBuilder({ page }).analyze();
  const belongsToEditor = ({ target }: { target: unknown }) => JSON.stringify(target).includes("mha-theme-park-editor");
  expect(report.passes.some(({ nodes }) => nodes.some(belongsToEditor))).toBe(true);
  expect(report.violations.flatMap((violation) => violation.nodes.filter(belongsToEditor)
    .filter(({ target }) => !(violation.id === "aria-allowed-role" && JSON.stringify(target).includes("ha-top-app-bar-fixed") && JSON.stringify(target).includes("#actions")))
    .map(({ target }) => ({ id: violation.id, target })))).toEqual([]);
});

test("header, icons and navigation can be customized and restored", async ({ page }) => {
  await write(personal, {
    "tabs.style": setting("hidden"), "tabs.content": setting("both"), "header.actions": setting(true),
    "header.color": setting("#2e4e58"), "header.divider": setting(false),
    "background.kind": setting("solid"), "background.color": setting("#ddeeee"), "frame.enabled": setting(true), "frame.margin": setting("10px"),
    "icons.sidebar": setting({ lovelace: "mdi:rocket-launch" }),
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
  await page.goto("/lovelace/sub");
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
  const config = await socket.call<{ views: { cards?: unknown[] }[] }>({ type: "lovelace/config", url_path: "lovelace" });
  const modified = structuredClone(config);
  modified.views[0]!.cards!.unshift({ type: "heading", heading: "Lab heading" });
  await socket.call({ type: "lovelace/config/save", url_path: "lovelace", config: modified });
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
    await socket.call({ type: "lovelace/config/save", url_path: "lovelace", config });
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
    await tab(page, "Portée").click();
    await expect(page.getByLabel("Propriétaire").locator('option[value="shared"]')).toHaveCount(0);
  } finally {
    const current = await get(viewer);
    const revisions = Object.fromEntries(current.documents.filter((item) => item.owner === "personal").map((item) => [item.dashboard, item.revision]));
    await viewer.call({ type: "mha_theme_park/reset_all", owner: "personal", revisions });
    viewer.close();
  }
});

test("wall mode protects the first wake gesture and exits locally", async ({ page }) => {
  await socket.call({ type: "call_service", domain: "input_boolean", service: "turn_off", target: { entity_id: ["input_boolean.lab_switch", "input_boolean.lab_wake"] } });
  await page.addInitScript(() => {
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
          "wall.enabled": item(true), "wall.dashboards": item(["lovelace"]), "wall.full": item(true),
          "wall.mode": item("dark"), "wall.dim": item(true), "wall.saver": item(true), "wall.saverDelay": item(5),
          "wall.saverClock": item(true), "wall.wakeSensor": item("binary_sensor.lab_motion"), "wall.subview": item("button"),
        } }));
        window.dispatchEvent(new StorageEvent("storage", { key: `mha-theme-park:v1:${id}` }));
      }, 35);
    });
  });
  await page.goto(dashboard);
  await waitDashboard(page);
  const wall = page.getByRole("group", { name: "Commandes du mode mural" });
  await expect(wall).toBeVisible();
  await expect(page.locator("hui-root .header")).toBeHidden();
  await expect(page.locator("[data-mha-night]")).toBeAttached();
  const target = page.getByRole("switch", { name: "Lab switch" });
  const box = await target.boundingBox();
  expect(box).toBeTruthy();
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible({ timeout: 9000 });
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toHaveCount(0);
  await expect(target).not.toBeChecked();
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toBeVisible({ timeout: 9000 });
  await socket.call({ type: "call_service", domain: "input_boolean", service: "turn_on", target: { entity_id: "input_boolean.lab_wake" } });
  await expect(page.getByRole("dialog", { name: "Écran de veille" })).toHaveCount(0);
  await page.goto("/lovelace/sub");
  await expect(wall.getByRole("button", { name: "Retour", exact: true })).toBeVisible();
  await wall.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page).not.toHaveURL(/\/lovelace\/sub$/);
  await wall.getByRole("button", { name: "Quitter le mode mural" }).click();
  await expect(page).toHaveURL(/\/mha-theme-park$/);
  await expect(wall).toHaveCount(0);
  await expect(page.locator("[data-mha-night]")).toHaveCount(0);
  await page.goto(dashboard);
  await expect(page.locator("hui-root .header")).toBeVisible();
});

test("native Activity and History keep their own records and navigation", async ({ page }) => {
  await socket.call({ type: "call_service", domain: "input_number", service: "set_value", target: { entity_id: "input_number.lab_temperature" }, service_data: { value: 24 } });
  await socket.call({ type: "call_service", domain: "input_boolean", service: "toggle", target: { entity_id: "input_boolean.lab_switch" } });
  await openPanel(page);
  await expect(tab(page, "Activité")).toHaveCount(0);
  await expect(tab(page, "Historique")).toHaveCount(0);
  await tab(page, "Interface").click();
  await page.getByRole("switch", { name: "Mise en forme d’Activité" }).check();
  await page.getByRole("switch", { name: "Mise en forme d’Historique" }).check();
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
  await expect.poll(blur).toBe("blur(12px)");
  await expect(dialog).toHaveCSS("backdrop-filter", "blur(8px)");
  await expect(dialog).toHaveCSS("background-color", "color(srgb 0.266667 0.533333 0.6 / 0.5)");
  await write(personal, { "palette.card": setting("#667788"), "dialog.surfaceOpacity": setting(50, "frontend") });
  await expect(dialog).toHaveCSS("background-color", "color(srgb 0.4 0.466667 0.533333 / 0.5)");
  await write(personal, { "palette.card": setting("#667788"), "cards.color": setting("#224466") });
  await expect(dialog).toHaveCSS("background-color", "rgb(34, 68, 102)");
  await write(personal, { ...preferences, "shape.buttons": setting("0px"), "dialog.blur": setting("0px", "frontend") });
  await expect.poll(blur).toBe("blur(0px)");
  await expect(sidebar).toHaveCSS("border-radius", "0px");
  await expect.poll(() => sidebar.evaluate((node) => getComputedStyle(node, "::before").borderRadius)).toBe("0px");

  await page.goto("/home");
  const homeHeader = page.locator("ha-panel-home hui-root .header").first();
  await expect(homeHeader).toHaveCSS("top", "16px");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(homeHeader).toBeVisible();
  await expect.poll(async () => Math.round((await homeHeader.boundingBox())?.x ?? -1)).toBe(16);
  await expect.poll(async () => Math.round((await homeHeader.boundingBox())?.width ?? -1)).toBe(359);
  for (const path of ["/config", "/logbook", "/history", "/mha-theme-park"]) {
    await page.goto(path);
    await expect.poll(async () => Math.round((await drawer.boundingBox())?.x ?? -1)).toBe(16);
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


test("touch wakes the wall screen without operating the underlying switch", async ({ browser, browserName }) => {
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
    await tab(page, "Mur").click();
    const deviceToggle = page.getByLabel("Mode mural sur cet appareil", { exact: true });
    await expect(deviceToggle).toBeChecked();
    await deviceToggle.uncheck();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await page.reload();
    await tab(page, "Mur").click();
    await expect(deviceToggle).not.toBeChecked();
  } finally { await context.close(); }
});
