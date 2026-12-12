import {writeLocal} from "./local-preferences";
import { expect, test, type Page, type Locator } from "@playwright/test";
import { login } from "../lab/provision.mjs";
import type { Entries } from "../../frontend/src/registry";

const marker = "data-mha-pointer-focus";

// Seed only browser-local preferences: no writes to the legacy HA store.
async function preferences(page: Page, entries: Entries = {}, enabled = true) {
  await writeLocal(page,entries,enabled);
}

async function hiddenRing(row: Locator): Promise<boolean> {
  return row.evaluate(e => {
    const hidden = (s: CSSStyleDeclaration) => s.outlineStyle === "none" || s.outlineWidth === "0px" || s.outlineColor === "rgba(0, 0, 0, 0)";
    const base = e.shadowRoot!.querySelector(".base")!;
    const control = e.shadowRoot!.querySelector(".control");
    return hidden(getComputedStyle(base)) && (!control || hidden(getComputedStyle(control, "::before")));
  });
}

test("pointer focus is inert with empty preferences, hidden while styling is active, and reversible", async ({ page }) => {
  const auth = await login();
  await page.addInitScript(a => localStorage.setItem("hassTokens", JSON.stringify(a)), auth);
  await page.goto("/lab-main/main");
  const row = page.locator("ha-sidebar ha-list-item-button.notifications");
  await expect(row).toBeVisible();
  await preferences(page);
  // The local-only redesign deliberately leaves an empty installation inert.
  await row.click();
  await page.locator("notification-drawer ha-icon-button-prev").click();
  await expect(row).not.toHaveAttribute(marker, "");
  const styling:Entries={"cards.opacity":{value:100,apply:"frontend"}};
  await preferences(page,styling);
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
  const closeInfo = async () => {
    await closeMoreInfo.click({timeout:8000});
    await expect(page.locator("ha-more-info-dialog")).not.toBeVisible();
    // HA completes its asynchronous URL cleanup after the host becomes hidden.
    // Wait before moving focus or navigating to another page.
    await expect(page).toHaveURL(url=>!url.searchParams.has("more-info-entity-id"));
  };

  await row.click();
  await expect(closeDrawer).toBeVisible();
  await closeDrawer.click();
  await expect(row).toHaveAttribute(marker, "");
  await expect.poll(() => hiddenRing(row)).toBe(true);
  await expect.poll(() => row.evaluate(e => e.matches(":focus-within"))).toBe(true);
  await badge.click();
  await closeInfo();
  // The host can become invisible before HA completes its close transition
  // and restores focus. Starting keyboard navigation then races that restore.
  await expect(badge).toBeFocused();
  await expect(badgeHost).toHaveAttribute(marker, "");
  await expect(badge).toHaveCSS("border-color", border);
  await expect(badge).toHaveCSS("box-shadow", shadow);

  // Keyboard re-enables the native focus decoration, with no focus() calls in MHA.
  await page.keyboard.press("Tab");
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await expect(row).not.toHaveAttribute(marker, "");
  // Use a real sequential keyboard focus transition. Programmatic focus
  // after pointer interaction is not a reliable :focus-visible trigger.
  await badgeHost.evaluate(e=>{
    const before=document.createElement("button");
    before.id="focus-test-before-badge";before.textContent="Keyboard anchor";
    before.style.cssText="position:fixed;left:0;top:0;width:1px;height:1px;opacity:0";
    e.parentNode!.insertBefore(before,e);
  });
  await page.locator("#focus-test-before-badge").focus();
  await page.keyboard.press("Tab");
  await expect(badge).toBeFocused();
  await expect.poll(() => badge.evaluate(e => e.matches(":focus-visible"))).toBe(true);
  await expect.poll(() => badge.evaluate(e => getComputedStyle(e).borderColor)).not.toBe(border);

  // Soft preset must stay applied after pointer focus restoration.
  await preferences(page, {"buttons.badge": {value:"soft",apply:"frontend"}});
  await page.mouse.click(550,650);
  await expect.poll(() => badge.evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe("rgb(255, 255, 255)");
  const soft = await badge.evaluate(e => getComputedStyle(e).backgroundColor);
  await badge.click();
  await closeInfo();
  await expect(badgeHost).toHaveAttribute(marker, "");
  await expect(badge).toHaveCSS("background-color", soft);
  await expect(badge).toHaveCSS("border-color", border);

  // Disabling MHA removes the policy and all owned styles immediately.
  await preferences(page, {}, false);
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await expect(badgeHost.locator("style[data-mha=pointer-focus]")).toHaveCount(0);
  await badge.click();
  await closeInfo();
  await expect(badgeHost).not.toHaveAttribute(marker, "");
  await preferences(page,styling);
  await badge.click();
  await closeInfo();
  await expect(badgeHost).toHaveAttribute(marker, "");

  // Native settings update rows use the same component as Notifications.
  await page.locator('ha-sidebar a[href="/config"]').click();
  await expect(page).toHaveURL(url=>url.pathname==="/config"||url.pathname==="/config/dashboard");
  await expect(page.locator("ha-config-dashboard")).toBeVisible();
  await preferences(page,styling);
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
  await closeInfo();
  await expect(updateRow).toHaveAttribute(marker,"");
  await expect.poll(() => hiddenRing(updateRow)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(updateRow).not.toHaveAttribute(marker,"");

  // Recovery mode also leaves native behavior alone, even with MHA installed.
  await page.goto("/lab-main/main?mha_safe=1");
  await expect(page).toHaveURL(url=>url.pathname==="/lab-main/main"&&url.searchParams.get("mha_safe")==="1");
  await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem("mha-theme-park:safe"))).toBe("1");
  await expect(row).toBeVisible();
  await row.click();
  await closeDrawer.click();
  await expect(row).not.toHaveAttribute(marker,"");
  await expect(row.locator("style[data-mha=pointer-focus]")).toHaveCount(0);
});

test("MHA editor native fields and dropdowns inherit the applied interface style", async ({page}) => {
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const entries: Entries={
    "shape.fields":{value:"27px",apply:"frontend"},
    "fields.style":{value:"filled",apply:"frontend"},
    "cards.color":{value:"#334455",apply:"frontend"},
    "palette.primary":{value:"#aabbcc",apply:"frontend"},
  };
  await page.goto("/mha-theme-park/transfer");
  await page.locator("mha-theme-park-editor #preset-file").setInputFiles({name:"lab.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"mha-theme-park-preset",schemaVersion:1,name:"Lab",modules:{palette:{preferences:{"palette.primary":{value:"#123456",apply:"frontend"}}}}}))});
  const select=page.locator("mha-theme-park-editor #import-mode");
  await expect(select).toBeVisible();
  const field=select.locator("ha-picker-field :is(.field,ha-combo-box-item)").first();
  await expect(field).toBeVisible();
  const originalRadius=await field.evaluate(e=>getComputedStyle(e).borderRadius);
  await preferences(page,entries);
  await expect(field).toHaveCSS("border-radius","27px");
  await select.click();
  const menu=select.locator("ha-dropdown #menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS("border-radius","27px");
  await expect(menu).toHaveCSS("background-color","rgb(51, 68, 85)");
  await page.keyboard.press("Escape");
  await preferences(page,{},false);
  await expect(field).toHaveCSS("border-radius",originalRadius);
  await page.goto("/mha-theme-park/transfer");
  const input=page.locator("mha-theme-park-editor #export-name");
  await expect(input).toBeVisible();
  const radius=()=>input.evaluate(e=>{
    const inner=e.shadowRoot?.querySelector(".input")?.shadowRoot?.querySelector('[part~="base"]');
    return getComputedStyle(inner??e).borderRadius;
  });
  await preferences(page,entries);
  await expect.poll(radius).toBe("27px");
  await preferences(page,{},false);
  await expect.poll(radius).not.toBe("27px");
});

test("pointer focus on Lovelace cards preserves the normal styled border and shadow",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/lab-main/main");
  const dashboard=page.locator("hui-root");
  await expect(dashboard).toBeVisible();
  await dashboard.evaluate(async(root:any)=>{
    const neutral=document.createElement("button");
    neutral.id="focus-test-neutral";
    neutral.textContent="Neutral focus target";
    neutral.style.cssText="position:fixed;bottom:10px;right:260px;z-index:4;";
    root.shadowRoot.append(neutral);
    for(const [type,top] of [["button",80],["tile",245],["gauge",410]] as const){
      await customElements.whenDefined("hui-"+type+"-card");
      const card=document.createElement("hui-"+type+"-card") as any;
      card.hass=root.hass;
      card.setConfig({type,entity:"sensor.lab_temperature",name:"Focus "+type,tap_action:{action:"more-info"}});
      card.id="focus-card-"+type;
      card.style.cssText="position:fixed;top:"+top+"px;right:50px;width:220px;z-index:2;";
      root.shadowRoot.append(card);
    }
  });
  const tile=page.locator("#focus-card-tile ha-card");
  const close=page.locator("ha-more-info-dialog ha-icon-button[slot=headerNavigationIcon]").first();
  // An empty installation must restore this browser's native pointer focus,
  // including WebKit's own HA ring, rather than suppressing it globally.
  await tile.locator("ha-tile-container .background").click();
  await expect(close).toBeVisible();
  await close.click();
  await expect(page.locator("ha-more-info-dialog")).not.toBeVisible();
  const nativeFocus=await tile.evaluate(e=>getComputedStyle(e).getPropertyValue("--shadow-focus").trim());
  await preferences(page,{"cards.border":{value:"#224466",apply:"frontend"},"cards.shadow":{value:"soft",apply:"frontend"}});
  for(const type of ["button","tile","gauge"]){
    const card=page.locator("#focus-card-"+type+" ha-card");
    const action=type==="tile"?card.locator("ha-tile-container .background"):card;
    await page.locator("#focus-test-neutral").click();
    await expect(card).toBeVisible();
    await expect(card).toHaveCSS("border-color","rgb(34, 68, 102)");
    await card.evaluate(e=>{(e as HTMLElement).style.transition="none";});
    const normal=await card.evaluate(e=>getComputedStyle(e).boxShadow);
    await action.click();
    await expect(close).toBeVisible();
    await close.click();
    await expect(card).toHaveAttribute(marker,"");
    await expect(card).toHaveCSS("border-color","rgb(34, 68, 102)");
    await expect(card).toHaveCSS("box-shadow",normal);
    await page.keyboard.press("Tab");
    await expect(card).not.toHaveAttribute(marker,"");
  }
  await page.locator("#focus-test-neutral").click();
  await preferences(page);
  // Native card borders animate when the preference is removed. Wait for
  // the actual baseline rather than sampling the previous themed color.
  await expect(tile).toHaveCSS("border-color","rgba(0, 0, 0, 0.12)");
  const bg=tile.locator("ha-tile-container .background");
  const normalBorder=await tile.evaluate(e=>getComputedStyle(e).borderColor);
  await bg.click();
  await close.click();
  await expect(tile).toHaveCSS("border-color",normalBorder);
  await expect.poll(()=>tile.evaluate(e=>getComputedStyle(e).getPropertyValue("--shadow-focus").trim())).toBe(nativeFocus);
  await preferences(page,{},false);
  await expect(tile).not.toHaveAttribute(marker,"");
});
