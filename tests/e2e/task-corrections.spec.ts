import { expect, test } from "@playwright/test";
import { connect, login } from "../lab/provision.mjs";
import type { Entries } from "../../frontend/src/registry";
import type { Snapshot } from "../../frontend/src/preferences";

test("map and native settings use reversible MHA styles", async ({ page }) => {
  const auth = await login();
  const socket = await connect(auth);
  const key = { owner: "personal", dashboard: "" };
  const get = () => socket.call<Snapshot>({ type: "mha_theme_park/get" });
  const doc = (s: Snapshot) => s.documents.find(d => d.owner === key.owner && d.dashboard === key.dashboard);
  const initial = doc(await get())?.entries ?? {};
  const save = async (entries: Entries) => socket.call({ type: "mha_theme_park/put", ...key, revision: doc(await get())?.revision ?? 0, entries });
  const setting = (value: string | boolean) => ({ value, apply: "frontend" as const });
  await page.addInitScript(a => localStorage.setItem("hassTokens", JSON.stringify(a)), auth);
  try {
    await save({});
    await page.goto("/map");
    const map = page.locator("hui-map-card ha-map").first();
    const overview = page.locator("hui-map-overview .panel").first();
    await expect(map).toBeVisible();
    await expect(overview).toBeVisible();
    const nativeLeft = (await map.boundingBox())!.x;
    expect(nativeLeft).toBeGreaterThan(30);
    await save({"sidebar.floating": setting(true), "shape.cards": setting("22px"), "shape.buttons": setting("18px"), "cards.color": setting("#334455"), "native.settingsIcons": setting(true), "palette.accent": setting("#aabbcc")});
    await expect.poll(async () => Math.round((await map.boundingBox())!.x)).toBeLessThanOrEqual(2);
    await expect(overview).toHaveCSS("border-radius", "22px");
    await expect(overview).toHaveCSS("background-color", "rgb(51, 68, 85)");
    expect((await overview.boundingBox())!.x).toBeGreaterThan(30);
    await page.goto("/config");
    const icon = page.locator("ha-config-navigation-list .icon-background").first();
    await expect(icon).toHaveCSS("color", "rgb(170, 187, 204)");
    await page.goto("/config/info");
    const about = page.locator("ha-config-info .icon-background").first();
    await expect(about).toHaveCSS("color", "rgb(170, 187, 204)");
    await save({});
    await expect(about).not.toHaveCSS("color", "rgb(170, 187, 204)");
    await page.goto("/map");
    await expect.poll(async () => Math.round((await map.boundingBox())?.x ?? 0)).toBe(Math.round(nativeLeft));
  } finally { await save(initial); socket.close(); }
});

test("dashboard pills, title alignment and filled button contrast", async ({ page }) => {
  const auth = await login(), socket = await connect(auth);
  const key = { owner: "personal", dashboard: "" };
  const get = () => socket.call<Snapshot>({ type: "mha_theme_park/get" });
  const doc = (s: Snapshot) => s.documents.find(d => d.owner === key.owner && d.dashboard === key.dashboard);
  const initial = doc(await get())?.entries ?? {};
  const save = async (entries: Entries) => socket.call({type:"mha_theme_park/put",...key,revision:doc(await get())?.revision??0,entries});
  const setting = (value: string | boolean) => ({value,apply:"dashboards" as const});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try {
    await save({"title.visible":setting(true),"tabs.style":setting("pills"),"header.actions":setting(true),"palette.primary":{value:"#ffffff",apply:"frontend"},"buttons.button":{value:"filled",apply:"frontend"}});
    await page.goto("/lab-main/main");
    await expect(page.locator("hui-root [data-mha-dashboard-title]")).toHaveCount(0);
    await expect(page.locator("hui-root .toolbar .main-title")).toHaveCount(0);
    const tab = page.locator("hui-root ha-tab-group-tab[aria-selected=true]").first();
    await expect(tab).toBeVisible();
    await expect.poll(()=>tab.evaluate(e=>e.shadowRoot?.querySelector('[part~="base"]')?.getBoundingClientRect().height)).toBe(36);
    const toolbar = page.locator("hui-root .toolbar").first();
    const actions = page.locator("hui-root [data-mha-action-trigger]").first();
    await expect(actions).toBeVisible();
    await expect.poll(async () => {
      const bar = await toolbar.boundingBox(), menu = await actions.boundingBox();
      return bar && menu ? bar.x + bar.width - menu.x - menu.width : Infinity;
    }).toBeLessThan(40);
    await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--ha-color-on-primary-loud").trim())).toBe("black");
  } finally {await save(initial);socket.close();}
});
