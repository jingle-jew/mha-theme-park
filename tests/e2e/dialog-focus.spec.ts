import { expect, test, type Page, type Locator } from "@playwright/test";
import { login } from "../lab/provision.mjs";
import type { Entries } from "../../frontend/src/registry";

const marker = "data-mha-pointer-focus";
const asset = "/mha_theme_park/0.1.0-beta.14/mha-theme-park.js";

// Override the client snapshot only: no changes to persistent HA preferences.
async function preferences(page: Page, entries: Entries = {}, enabled = true) {
  await page.evaluate(async ({ asset, entries, enabled }) => {
    const module = await import(asset);
    const runtime = Object.values(module).find((v: any) => v && typeof v === "object" && "frontendEnabled" in v) as any;
    if (!runtime) throw Error("MHA runtime unavailable");
    runtime.snapshot = { schema: 1, enabled, controlRevision: 0, documents: [{owner:"personal", dashboard:"", revision:0, entries}] };
    runtime.loaded = true;
    runtime.refresh();
    runtime.changed();
  }, {asset, entries, enabled});
}

async function hiddenRing(row: Locator): Promise<boolean> {
  return row.evaluate(e => {
    const hidden = (s: CSSStyleDeclaration) => s.outlineStyle === "none" || s.outlineWidth === "0px" || s.outlineColor === "rgba(0, 0, 0, 0)";
    const base = e.shadowRoot!.querySelector(".base")!;
    const control = e.shadowRoot!.querySelector(".control");
    return hidden(getComputedStyle(base)) && (!control || hidden(getComputedStyle(control, "::before")));
  });
}

test("pointer focus is hidden by default on native lists and badges and reversible", async ({ page }) => {
  const auth = await login();
  await page.addInitScript(a => localStorage.setItem("hassTokens", JSON.stringify(a)), auth);
  await page.goto("/lab-main/main");
  const row = page.locator("ha-sidebar ha-list-item-button.notifications");
  await expect(row).toBeVisible();
  await preferences(page);
  await page.locator("hui-root").evaluate(async (root: any) => {
    await customElements.whenDefined("hui-entity-badge");
    const badge = document.createElement("hui-entity-badge") as any;
    badge.hass = root.hass;
    badge.setConfig({type:"entity", entity:"sensor.lab_temperature", color:"red", tap_action:{action:"more-info"}});
    badge.id = "focus-test-badge";
    badge.style.cssText = "position:fixed;top:90px;right:100px;z-index:2";
    root.shadowRoot.append(badge);
  });
  const badgeHost = page.locator("#focus-test-badge ha-badge");
  const badge = badgeHost.locator(".badge");
  await expect(badge).toBeVisible();
  const border = await badge.evaluate(e => getComputedStyle(e).borderColor);
  const shadow = await badge.evaluate(e => getComputedStyle(e).boxShadow);
  const closeDrawer = page.locator("notification-drawer ha-icon-button-prev");
  const closeMoreInfo = page.locator("ha-more-info-dialog ha-icon-button[slot=headerNavigationIcon]").first();

  await row.click();
  await expect(closeDrawer).toBeVisible();
  await closeDrawer.click();
  await expect(row).toHaveAttribute(marker, "");
  await expect.poll(() => hiddenRing(row)).toBe(true);
  await expect.poll(() => row.evaluate(e => e.matches(":focus-within"))).toBe(true);
  await badge.click();
  await closeMoreInfo.click({timeout:8000});
  await expect(badgeHost).toHaveAttribute(marker, "");
  await expect(badge).toHaveCSS("border-color", border);
  await expect(badge).toHaveCSS("box-shadow", shadow);

  // Keyboard re-enables the native focus decoration, with no focus() calls in MHA.
  await page.keyboard.press("Tab");
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await expect(row).not.toHaveAttribute(marker, "");
  await badge.focus();
  await expect.poll(() => badge.evaluate(e => e.matches(":focus-visible"))).toBe(true);
  await expect.poll(() => badge.evaluate(e => getComputedStyle(e).borderColor)).not.toBe(border);

  // Soft preset must stay applied after pointer focus restoration.
  await preferences(page, {"buttons.badge": {value:"soft",apply:"frontend"}});
  await page.mouse.click(550,650);
  await expect.poll(() => badge.evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe("rgb(255, 255, 255)");
  const soft = await badge.evaluate(e => getComputedStyle(e).backgroundColor);
  await badge.click();
  await closeMoreInfo.click({timeout:8000});
  await expect(badgeHost).toHaveAttribute(marker, "");
  await expect(badge).toHaveCSS("background-color", soft);
  await expect(badge).toHaveCSS("border-color", border);

  // Disabling MHA removes the policy and all owned styles immediately.
  await preferences(page, {}, false);
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await expect(badgeHost.locator("style[data-mha=pointer-focus]")).toHaveCount(0);
  await badge.click();
  await closeMoreInfo.click({timeout:8000});
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await preferences(page);
  await badge.click();
  await closeMoreInfo.click({timeout:8000});
  await expect(badgeHost).toHaveAttribute(marker, "");

  // Native settings update rows use the same component as Notifications.
  await page.goto("/config/dashboard");
  await expect(page.locator("ha-config-dashboard")).toBeVisible();
  await preferences(page);
  await page.locator("ha-config-dashboard").evaluate(async (root: any) => {
    await customElements.whenDefined("ha-config-updates");
    const update = document.createElement("ha-config-updates") as any;
    const state = root.hass.states["sensor.lab_temperature"];
    update.updateEntities = [{...state,attributes:{...state.attributes,friendly_name:"Focus test update",title:"Focus test update",latest_version:"2.0",installed_version:"1.0"}}];
    update.id = "focus-test-update";
    update.style.cssText = "position:fixed;top:150px;right:40px;width:350px;z-index:2;background:white";
    root.shadowRoot.append(update);
  });
  const updateRow = page.locator("#focus-test-update ha-list-item-button");
  await expect(updateRow).toBeVisible();
  await updateRow.click();
  await closeMoreInfo.click({timeout:8000});
  await expect(updateRow).toHaveAttribute(marker,"");
  await expect.poll(() => hiddenRing(updateRow)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(updateRow).not.toHaveAttribute(marker,"");

  // Recovery mode also leaves native behavior alone, even with MHA installed.
  await page.goto("/lab-main/main?mha_safe=1");
  await expect(row).toBeVisible();
  await row.click();
  await closeDrawer.click();
  await expect(row).not.toHaveAttribute(marker,"");
  await expect(row.locator("style[data-mha=pointer-focus]")).toHaveCount(0);
});
