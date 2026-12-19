import { test, expect } from "@playwright/test";
import { login, connect } from "../lab/provision.mjs";
import { localLab, writeValues } from "./local-preferences";

test("detached header clears the integrations search strip only", async ({page}) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await page.setViewportSize({width:925,height:883});
    await writeValues(page, {"native.floatingHeader":true,"palette.card":"#334455"});
    await page.goto("/config/integrations/dashboard");
    const strip = page.locator("ha-config-integrations-dashboard .search");
    await expect(strip).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
    await expect(strip.locator("ha-input-search input")).toBeVisible();
    await writeValues(page, {"native.floatingHeader":false,"palette.card":"#334455"});
    await expect(strip).not.toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  } finally { ws.close(); }
});

test("inactive and disabled filter chips retain palette and control overrides", async ({page}) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await page.setViewportSize({width:925,height:883});
    await writeValues(page, {"palette.secondaryBackground":"#314253"});
    await page.goto("/config/devices/dashboard?sort=name");
    const chip = page.locator("ha-filter-pane-chip ha-assist-chip").first();
    const button = chip.locator("button");
    await expect(button).toHaveCSS("background-color","rgb(49, 66, 83)");
    await chip.evaluate(e=>e.setAttribute("disabled",""));
    await expect(button).toBeDisabled();
    await writeValues(page, {"buttons.inactive":"#102030", "buttons.hover":"#ffffff"});
    await expect(button).toHaveCSS("background-color","rgb(16, 32, 48)");
    await button.hover({force:true});
    await expect(button).toBeDisabled();
    await expect(button).toHaveCSS("background-color","rgb(16, 32, 48)");
  } finally { ws.close(); }
});

test("disabled badge follows the inactive style without hover paint", async ({page}) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, {"buttons.badge":"filled","palette.primary":"#123456","buttons.hover":"#ffffff"});
    await page.goto("/lab-main/main");
    await page.locator("hui-root").first().evaluate(async root => {
      await customElements.whenDefined("ha-badge");
      const badge = document.createElement("ha-badge");
      badge.id = "disabled-test";
      badge.setAttribute("disabled","");
      badge.textContent = "Lab";
      root.shadowRoot!.append(badge);
    });
    const surface = page.locator("#disabled-test .badge");
    await expect(surface).toHaveCSS("background-color","rgb(18, 52, 86)");
    await surface.hover({force:true});
    await expect(surface).toHaveCSS("background-color","rgb(18, 52, 86)");
  } finally { ws.close(); }
});
