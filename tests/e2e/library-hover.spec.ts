import { expect, test } from "@playwright/test";
import { login } from "../lab/provision.mjs";

test("home section cards clip hovered rows to their current corners", async ({ page }) => {
  await page.addInitScript(auth => localStorage.setItem("hassTokens", JSON.stringify(auth)), await login());
  await page.goto("/mha-theme-park");
  const card = page.locator(".native-library > section > ha-card").first();
  const rows = card.locator("[data-mha-page]");
  for (const radius of [30, 0]) {
    await card.evaluate((el, value) => el.style.setProperty("--ha-card-border-radius", value + "px"), radius);
    await expect(card).toHaveCSS("border-radius", `${radius}px`);
    for (const row of [rows.first(), rows.last()]) {
      await row.hover();
      const hits = await row.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const root = el.getRootNode() as ShadowRoot;
        const y = el.matches(":first-child") ? rect.top + 4 : rect.bottom - 4;
        const hitsRow = (x: number, y: number) => root.elementFromPoint(x, y)?.closest("[data-mha-page]") === el;
        return { corner: hitsRow(rect.left + 4, y), center: hitsRow(rect.left + rect.width / 2, rect.top + rect.height / 2) };
      });
      expect(hits.corner).toBe(radius === 0);
      expect(hits.center).toBe(true);
    }
  }
});
