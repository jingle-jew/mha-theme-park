import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { login, connect } from "../lab/provision.mjs";
import { localLab, writeValues } from "./local-preferences";
import type { Values } from "../../frontend/src/registry";

const appearance: Values = {
  "native.floatingLists": true, "sidebar.floating": true,
  "shape.cards": "24px", "cards.borderWidth": "1px", "cards.shadow": "soft",
  "cards.color": "#fafafa", "cards.opacity": 85, "cards.blur": "8px",
  "background.kind": "solid", "background.color": "#2468a0", "background.dim": 0,
};

test.beforeEach(async ({ page }) => {
  if (process.env.MHA_TEST_INSTALLED) return;
  // Test the candidate build without installing it on any HA instance.
  await page.route("**/mha_theme_park/**/*.js*", route => {
    const file = new URL(route.request().url()).pathname.split("/").slice(3).join("/");
    return route.fulfill({ path: resolve("dist/frontend", file), contentType: "text/javascript" });
  });
});

test("native list pages share one full-height surface and restore on suspension", async ({ page }) => {
  test.setTimeout(150_000);
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, { ...appearance, "cards.shadow": "none", "sidebar.floatingShadow": "none" });
    for (const path of ["/marketplace/browse", "/config/entities", "/config/devices/dashboard", "/config/automation/dashboard", "/config/scene/dashboard", "/config/script/dashboard", "/config/blueprint/dashboard", "/config/voice-assistants/expose"]) {
      await page.goto(path);
      const layout = page.locator("hass-tabs-subpage-data-table");
      await expect(layout).toBeVisible();
      if (path.startsWith("/marketplace")) {
        await expect.poll(() => page.locator("ha-panel-marketplace").evaluate((e:any) => typeof e._info?.warning_accepted)).toBe("boolean");
        if (await page.locator("ha-marketplace-warning").count()) {
          await page.locator("ha-marketplace-warning ha-checkbox").click();
          await page.locator('ha-marketplace-warning ha-button[slot="primaryAction"]').click();
          await expect(page.locator("ha-marketplace-warning")).toHaveCount(0);
        }
      }
      const surface = layout.locator("hass-tabs-subpage > .container");
      await expect(surface).toHaveCSS("border-radius", "24px");
      await expect(surface).toHaveCSS("backdrop-filter", "blur(8px)");
      const box = (await surface.boundingBox())!;
      expect(box.height).toBeGreaterThan(500);
      expect(box.y + box.height).toBeLessThanOrEqual(840);
      const shell = (await layout.boundingBox())!;
      expect(box.x - shell.x).toBeGreaterThanOrEqual(8);
      expect(shell.width - box.width).toBeGreaterThanOrEqual(16);
      const toolbar = (await layout.locator("hass-tabs-subpage > .toolbar").boundingBox())!;
      expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(box.y);
      // The margin really exposes the wallpaper, including through parent shells.
      const png = PNG.sync.read(await page.screenshot({ scale: "css" }));
      const i = (Math.floor(box.y + box.height / 2) * png.width + Math.floor(box.x - 4)) * 4;
      expect([...png.data.subarray(i, i + 3)]).toEqual([36, 104, 160]);
    }
    await page.goto("/config/entities");
    const surface = page.locator("hass-tabs-subpage > .container");
    await writeValues(page, { ...appearance, "module.global.suspended": true });
    await expect(surface).not.toHaveCSS("border-radius", "24px");
    await writeValues(page, appearance);
    await expect(surface).toHaveCSS("border-radius", "24px");
    await writeValues(page, { ...appearance, "native.floatingLists": false });
    await expect(surface).not.toHaveCSS("border-radius", "24px");
  } finally { ws.close(); }
});

test("mobile search, native scrolling, menus and empty space stay within the surface", async ({ page }) => {
  test.setTimeout(150_000);
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, appearance);
    await page.goto("/config/entities");
    const layout = page.locator("hass-tabs-subpage-data-table");
    const table = layout.locator("ha-data-table");
    const surface = layout.locator("hass-tabs-subpage > .container");
    await expect(surface).toHaveCSS("border-radius", "24px");
    // Hundreds of synthetic rows through the real native table and virtualizer.
    await table.evaluate((element: any) => {
      const sample = element.data[0];
      element.data = Array.from({ length: 600 }, (_, i) => ({ ...sample, id: `mha-list-${i}`, entity_id: `sensor.mha_list_${i}`, name: `List item ${i}` }));
    });
    const scroller = table.locator(".scroller");
    await expect.poll(() => scroller.evaluate(e => e.scrollHeight - e.clientHeight)).toBeGreaterThan(1000);
    await scroller.evaluate(e => { e.scrollTop = e.scrollHeight; });
    await expect.poll(() => scroller.evaluate(e => e.scrollTop)).toBeGreaterThan(1000);
    // The native virtualizer refines its estimated scroll extent as rows are
    // measured. Keep asking for the end until the actual final row renders.
    await expect.poll(async () => {
      await scroller.evaluate(e => { e.scrollTop = e.scrollHeight; });
      return table.locator("lit-virtualizer").textContent();
    }).toContain("List item 599");
    await expect.poll(() => table.locator(".mdc-data-table__row").count()).toBeLessThan(100);
    for (const width of [768, 390, 320, 1280]) {
      await page.setViewportSize({ width, height: 840 });
      const search = layout.locator("ha-input-search input:visible");
      await expect(search).toBeVisible();
      if (width < 871) {
        const tools = layout.locator("[data-mha-list-tools]");
        await expect(tools).toHaveAttribute("slot", "header");
        const toolbar = layout.locator("hass-tabs-subpage > .toolbar");
        const t = (await toolbar.boundingBox())!;
        const r = (await tools.boundingBox())!;
        expect(r.y).toBeGreaterThanOrEqual(t.y);
        expect(r.y + r.height).toBeLessThanOrEqual(t.y + t.height);
      } else await expect(layout.locator("[data-mha-list-tools]")).toHaveCount(0);
      const b = (await surface.boundingBox())!;
      const s = (await search.boundingBox())!;
      expect(s.y).toBeGreaterThanOrEqual(b.y);
      expect(s.y + s.height).toBeLessThan(b.y + b.height);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
      expect(b.y + b.height).toBeLessThanOrEqual(840);
      await search.fill("lab_temperature");
      await expect(search).toHaveValue("lab_temperature");
      await search.fill("");
      await page.screenshot({ path: test.info().outputPath(`floating-list-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 840 });
    const tools = layout.locator("[data-mha-list-tools]");
    await expect(tools).toBeVisible();
    await tools.locator("ha-filter-pane-chip").click();
    await expect(page.locator("ha-adaptive-dialog").getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("ha-adaptive-dialog[open]")).toHaveCount(0);
    // The moved controls still invoke HA's own grouping and selection handlers.
    const group = tools.locator("ha-dropdown").filter({ has: page.locator('ha-dropdown-item[value="reset"]') });
    await group.locator('[slot="trigger"]').click();
    await group.locator('ha-dropdown-item[value="reset"]').click();
    await expect.poll(() => table.evaluate((e: any) => e.groupColumn)).toBe("");
    await tools.locator(".select-mode-chip").first().click();
    await expect(layout.locator(".selection-bar")).toBeVisible();
    await layout.locator(".selection-bar ha-icon-button").click();
    await expect(tools).toBeVisible();
    // One item must leave the same large surface below it.
    await table.evaluate((e: any) => { e.data = e.data.slice(0, 1); });
    expect((await surface.boundingBox())!.height).toBeGreaterThan(600);
    await page.screenshot({ path: test.info().outputPath("floating-list-one-item.png") });
    await writeValues(page, { ...appearance, "native.floatingLists": false });
    await expect(layout.locator('[data-mha-list-search]')).toHaveCount(0);
    await expect(layout.locator('[data-mha-list-tools]')).toHaveCount(0);
    await expect(table.locator('.narrow-header-row[slot="header-row"]')).toBeVisible();
    await expect(layout.locator('hass-tabs-subpage > div[slot="header"] .search-toolbar')).toBeVisible();
    await writeValues(page, { ...appearance, "background.kind": "image", "background.image": "/static/icons/favicon-192x192.png" });
    await expect(surface).toHaveCSS("border-radius", "24px");
    await page.screenshot({ path: test.info().outputPath("floating-list-image.png") });
    await writeValues(page, { "native.floatingLists": true });
    await expect(surface).toHaveCSS("backdrop-filter", "none");
    await page.screenshot({ path: test.info().outputPath("floating-list-native-theme.png") });
  } finally { ws.close(); }
});

test("embedded tables retain their native surface and explicit zero overrides stay reversible", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, { ...appearance, "cards.opacity": 0, "cards.blur": "0px", "cards.borderWidth": "0px", "cards.shadow": "none", "shape.cards": "0px" });
    await page.goto("/config/entities");
    const layout = page.locator("hass-tabs-subpage-data-table");
    const surface = layout.locator("hass-tabs-subpage > .container");
    await expect(surface).toHaveCSS("background-color", /^(rgba\(0, 0, 0, 0\)|color\(srgb 0 0 0 \/ 0\))$/);
    await expect(surface).toHaveCSS("border-radius", "0px");
    await expect(surface).toHaveCSS("border-top-width", "0px");
    await layout.evaluate(element => {
      const original = element.shadowRoot!.querySelector("ha-data-table") as any;
      for (const tag of ["ha-card", "ha-dialog"]) {
        const parent = document.createElement(tag);
        parent.setAttribute("data-list-exclusion", "");
        const table = document.createElement("ha-data-table") as any;
        table.style.height = "137px";
        table.style.setProperty("--data-table-border-width", "2px");
        table.style.setProperty("--ha-data-table-background", "rgb(1, 2, 3)");
        table.columns = original.columns;
        table.data = original.data.slice(0, 1);
        parent.append(table);
        element.shadowRoot!.append(parent);
      }
    });
    for (const host of await layout.locator("[data-list-exclusion] ha-data-table").all()) await expect(host).toHaveCSS("height", "137px");
    const embedded = layout.locator("[data-list-exclusion] ha-data-table .mdc-data-table");
    await expect(embedded).toHaveCount(2);
    for (const table of await embedded.all()) {
      await expect(table).toHaveCSS("border-top-width", "2px");
      await expect(table).toHaveCSS("background-color", "rgb(1, 2, 3)");
    }
    await layout.evaluate(element => element.shadowRoot!.querySelectorAll("[data-list-exclusion]").forEach(e => e.remove()));
    await writeValues(page, {});
    await expect(surface).toHaveCSS("margin-top", "0px");
    await expect(layout.locator('style[data-mha="shadow"]')).toHaveCount(0);
  } finally { ws.close(); }
});

test("floating list bottom aligns with the sidebar inside the floating frame", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    for (const frame of [false, true]) {
      await writeValues(page, { ...appearance, "frame.enabled": frame, "frame.margin": "14px", "header.opacity": 60, "header.blur": "16px" });
      await page.goto("/config/devices/dashboard");
      const surface = page.locator("hass-tabs-subpage-data-table hass-tabs-subpage > .container");
      const sidebar = page.locator("home-assistant-main ha-sidebar");
      await expect(surface).toBeVisible();
      await expect.poll(async () => {
        const a = await surface.boundingBox(), b = await sidebar.boundingBox();
        return Math.abs((a!.y + a!.height) - (b!.y + b!.height));
      }).toBeLessThanOrEqual(1);
    }
  } finally { ws.close(); }
});
