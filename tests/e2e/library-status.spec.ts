import { expect, test } from "@playwright/test";
import { login } from "../lab/provision.mjs";
import { writeLocal } from "./local-preferences";

test("French home shows the sidebar headline and saved module status even with retained settings or only tabs active", async ({ page }) => {
  await page.addInitScript(auth => localStorage.setItem("hassTokens", JSON.stringify(auth)), await login());
  await page.goto("/mha-theme-park");
  const status = (id: string) => page.locator(`.native-library [data-mha-page="${id}"] [slot="supporting-text"]`);
  await expect(status("sidebar")).toBeVisible();
  for (const suspended of [false, true]) {
    await writeLocal(page, {
      "sidebar.position": { value: "right", apply: "frontend" },
      "module.sidebar.suspended": { value: suspended, apply: "frontend" },
      "module.header.suspended": { value: true, apply: "frontend" },
      "module.tabs.suspended": { value: suspended, apply: "frontend" },
    });
    const row = page.locator('.native-library ha-list-item-button[data-mha-page="sidebar"]');
    await expect(row.locator('[slot="headline"]')).toHaveText("Barre latérale");
    await expect(row).toHaveJSProperty("headline", "Barre latérale");
    await expect(status("sidebar")).toHaveText(`Navigation et barre latérale · ${suspended ? "Désactivé" : "Activé"}`);
    await expect(status("header")).toHaveText(suspended ? /^[^·]+ · Désactivé$/ : /^[^·]+ · Activé$/);
  }
});
