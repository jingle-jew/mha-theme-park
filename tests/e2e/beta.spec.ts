import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PNG } from "pngjs";
import { base, connect, installIntegration, login, uninstallIntegration, viewerCredentials, type LabSocket, type Tokens } from "../lab/provision.mjs";
import type { Entries, Entry } from "../../frontend/src/registry";
import type { DocumentKey, Snapshot } from "../../frontend/src/preferences";

let tokens: Tokens;
let socket: LabSocket;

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
    expect(modules).toEqual(["/mha_theme_park/0.1.0-beta.1/mha-theme-park.js"]);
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

test("editor previews, cancels, saves, reloads and resets with accessible controls", async ({ page }, info) => {
  await openPanel(page);
  const input = page.getByLabel("Couleur primaire", { exact: true });
  await input.fill("#44aabb");
  await expect(page.getByText("Modifications non enregistrées")).toBeVisible();
  await page.getByRole("button", { name: "Essayer sur le dashboard" }).click();
  await expect.poll(() => cssVar(page, "--primary-color")).toBe("#44aabb");
  expect(doc(await get(), personal)?.entries).toEqual({});
  await page.getByRole("button", { name: "Terminer l’essai MHA" }).click();
  await expect(input).toHaveValue("#44aabb");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(input).toHaveValue("");
  await input.fill("#884422");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
  await page.reload();
  await expect(input).toHaveValue("#884422");
  await input.focus();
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
    .map(({ target }) => ({ id: violation.id, target })))).toEqual([]);
});

test("native gauge, chart, header, icons and navigation can be customized and restored", async ({ page }) => {
  await write(personal, {
    "tabs.style": setting("hidden"), "tabs.content": setting("both"), "header.actions": setting(true),
    "header.color": setting("#2e4e58"), "header.divider": setting(false),
    "background.kind": setting("solid"), "background.color": setting("#ddeeee"), "frame.enabled": setting(true), "frame.margin": setting("10px"),
    "icons.sidebar": setting({ lovelace: "mdi:rocket-launch" }),
    "chart.style": setting("step"), "chart.width": setting(5), "chart.details": setting(true),
    "gauge.style": setting("ring"),
  });
  await page.goto(dashboard);
  await waitDashboard(page);
  await expect(page.locator("svg[data-mha-gauge=ring]")).toBeVisible();
  await expect(page.locator("ha-sidebar [data-mha-original-icon]").first()).toBeHidden();
  await expect(page.locator("ha-sidebar ha-icon[data-mha-owned]").first()).toBeVisible();
  await expect(page.locator("hui-root .header")).toHaveCSS("background-color", "rgb(46, 78, 88)");
  await expect(page.locator("hui-view-container")).toHaveCSS("margin-left", "10px");
  const chart = page.locator("state-history-chart-line ha-chart-base").first();
  await expect.poll(() => chart.evaluate((element) => {
    const series = (element as HTMLElement & { chart?: { getOption(): { series?: { step?: string; lineStyle?: { width?: number } }[] } } }).chart?.getOption().series;
    return series?.some((item) => item.step === "end" && item.lineStyle?.width === 5);
  })).toBe(true);
  await page.getByText("Vues", { exact: true }).click();
  await page.getByRole("link", { name: "Sensors" }).click();
  await expect(page.getByText("Humidity", { exact: true })).toBeVisible();
  await page.goto("/lovelace/sub");
  await expect(page.locator("ha-icon-button-arrow-prev")).toBeVisible();
  await page.goto(dashboard + "?edit=1");
  await expect(page.locator("hui-root .toolbar ha-button.exit-edit-mode")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Sensors" })).toBeVisible();
  await page.goto(dashboard);
  await expect(page.locator("[data-mha-gauge=ring]")).toBeVisible();
  await write(personal, {});
  await expect(page.locator("[data-mha-gauge]")).toHaveCount(0);
  await expect.poll(async () => (await shadowCounts(page)).mha).toBe(0);
  await expect(page.getByRole("tab", { name: "Sensors" })).toBeVisible();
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

test("history and activity read actual isolated Home Assistant records", async ({ page }) => {
  await socket.call({ type: "call_service", domain: "input_number", service: "set_value", target: { entity_id: "input_number.lab_temperature" }, service_data: { value: 24 } });
  await socket.call({ type: "call_service", domain: "input_number", service: "set_value", target: { entity_id: "input_number.lab_humidity" }, service_data: { value: 48 } });
  await socket.call({ type: "call_service", domain: "input_boolean", service: "toggle", target: { entity_id: "input_boolean.lab_switch" } });
  const hour = Math.floor(Date.now() / 3600_000) * 3600_000;
  await socket.call({
    type: "recorder/import_statistics",
    metadata: { name: "Lab recorded band", source: "mha_lab", statistic_id: "mha_lab:band", mean_type: 1, has_sum: false, unit_class: "temperature", unit_of_measurement: "°C" },
    stats: [1, 2, 4].map((hours) => ({ start: new Date(hour - hours * 3600_000).toISOString(), mean: 20 + hours, min: 18 + hours, max: 24 + hours })),
  });
  await openPanel(page);
  await tab(page, "Historique").click();
  const history = page.locator("mha-theme-park-history");
  const input = history.getByLabel("Entité ou identifiant de statistique", { exact: true });
  for (const id of ["sensor.lab_temperature", "sensor.lab_humidity", "input_boolean.lab_switch"]) {
    await input.fill(id);
    await history.getByRole("button", { name: "Ajouter" }).click();
  }
  await history.getByRole("button", { name: "Charger", exact: true }).click();
  await expect(history.getByRole("img", { name: "Historique numérique °C" })).toBeVisible();
  await expect(history.getByRole("img", { name: "Historique numérique %" })).toBeVisible();
  await expect(history.getByRole("img", { name: "Chronologie des changements d’état" })).toBeVisible();
  await expect(history.getByLabel("Style du tracé").locator('option[value="band"]')).toHaveCount(0);
  await history.getByLabel("Source").selectOption("statistics");
  await input.fill("mha_lab:band");
  await history.getByRole("button", { name: "Ajouter" }).click();
  await history.getByRole("button", { name: "Charger", exact: true }).click();
  await expect(history.getByLabel("Style du tracé").locator('option[value="band"]')).toHaveCount(1);
  const style = history.getByLabel("Style du tracé");
  for (const variant of ["classic", "soft", "glow", "minimal", "step", "bars", "columns", "band"]) {
    await style.selectOption(variant);
    if (variant === "bars") await expect(history.getByRole("img", { name: /Barres horizontales/ }).first()).toBeVisible();
    else await expect(history.getByRole("img", { name: /Historique numérique °C/ }).first()).toBeVisible();
  }
  await expect(history.locator("mha-theme-park-plot svg rect[fill-opacity]").first()).toBeVisible();
  await tab(page, "Activité").click();
  const activity = page.locator("mha-theme-park-activity");
  await activity.getByLabel("Entité", { exact: true }).fill("input_boolean.lab_switch");
  await activity.getByRole("button", { name: "Charger", exact: true }).click();
  await expect(activity.getByText("input_boolean.lab_switch", { exact: true }).first()).toBeVisible();
  await activity.getByLabel("Qui l’a fait").selectOption("person");
  await expect(activity.getByText("Lab administrator", { exact: true }).first()).toBeVisible();
});


test("all gauge geometries use compatible live HA data and release their native layers", async ({ page }) => {
  const key: DocumentKey = { owner: "personal", dashboard: "lab-alt" };
  await page.goto("/lab-alt/gauges");
  await expect(page.getByText("Gauge Temperature", { exact: true })).toBeVisible();
  const cases = [
    ["ticks", "Temperature"], ["dial", "Temperature"], ["ring", "Temperature"], ["ruler", "Temperature"], ["liquid", "Temperature"],
    ["thermo", "Temperature"], ["tank", "Tank"], ["battery", "Battery"], ["pulse", "Pulse"], ["air", "Air"], ["sun", "Light"],
  ] as const;
  for (const [variant, fixture] of cases) {
    await write(key, { "gauge.style": setting(variant) });
    const card = page.locator("hui-gauge-card").filter({ hasText: `Gauge ${fixture}` });
    await expect(card.locator(`svg[data-mha-gauge="${variant}"]`)).toBeVisible();
    await expect(card.locator("ha-gauge svg.text")).toBeVisible();
    if (variant === "battery") await expect(page.locator("hui-gauge-card").filter({ hasText: "Gauge Air" }).locator("svg.gauge")).toBeVisible();
  }
  await write(key, {});
  await expect(page.locator("[data-mha-gauge]")).toHaveCount(0);
  await expect(page.locator("hui-gauge-card svg.gauge").first()).toBeVisible();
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
    await write(personal, { "cards.opacity": setting(i * 12), "cards.blur": setting("3px"), "gauge.style": setting("ring") });
    await expect(page.locator("[data-mha-gauge=ring]")).toBeVisible();
    measurements.push(Math.round(performance.now() - start));
    await write(personal, {});
    await expect(page.locator("[data-mha-gauge=ring]")).toHaveCount(0);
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
    await expect(deviceToggle).toHaveValue("true");
    await deviceToggle.selectOption("false");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await page.reload();
    await tab(page, "Mur").click();
    await expect(deviceToggle).toHaveValue("false");
  } finally { await context.close(); }
});
