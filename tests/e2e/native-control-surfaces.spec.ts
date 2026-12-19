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
