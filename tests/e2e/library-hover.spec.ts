import { expect, test } from "@playwright/test";
import { login } from "../lab/provision.mjs";

test("home section cards clip hovered rows to their current corners", async ({ page }) => {
  await page.addInitScript(auth => localStorage.setItem("hassTokens", JSON.stringify(auth)), await login());
  await page.goto("/mha-theme-park");
  const card = page.locator(".native-library > section > ha-card").first();
  const rows = card.locator("[data-mha-page]");
  for (const radius of [30, 0]) {
    await card.evaluate((el, value) => el.style.setProperty("border-radius", value + "px", "important"), radius);
    await expect(card).toHaveCSS("border-radius", `${radius}px`);
    for (const row of [rows.first(), rows.last()]) {
      await row.hover();
      const inside = await row.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const root = el.getRootNode() as ShadowRoot;
        const y = el.matches(":first-child") ? rect.top + 4 : rect.bottom - 4;
        return root.elementFromPoint(rect.left + 4, y)?.closest("[data-mha-page]") === el;
      });
      expect(inside).toBe(radius === 0);
    }
  }
});
