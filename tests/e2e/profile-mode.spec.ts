import {writeValues} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login} from "../lab/provision.mjs";
test("profile uses native buttons to select theme mode and restores native radio controls",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/profile");
  const settings=page.locator("ha-pick-theme-row ha-theme-settings");
  const radio=settings.locator('ha-radio-group[name="dark_mode"]');
  await expect(radio).toBeAttached();
  const initial=await page.locator("home-assistant").evaluate((e:any)=>e.hass.selectedTheme??{});
  async function prefs(values:Record<string,string>){
    await writeValues(page,values);
  }
  const row=settings.locator("[data-mha-theme-mode-buttons]");
  try{
    await prefs({"buttons.button":"soft","shape.buttons":"22px"});
    await expect(row.locator("ha-button")).toHaveCount(3);
    await expect(radio).toBeHidden();
    await expect(row).toHaveCSS("gap","8px");
    await expect(row.locator("ha-button").first().locator('[part~="base"]')).toHaveCSS("border-radius","22px");
    for(const mode of ["dark","light","auto"]){
      const button=row.locator('ha-button[data-mode="'+mode+'"]');
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed","true");
      await expect(row.locator('ha-button[aria-pressed="true"]')).toHaveCount(1);
      await expect.poll(()=>radio.evaluate((e:any)=>e.value)).toBe(mode);
      await expect.poll(()=>page.locator("home-assistant").evaluate((e:any)=>e.hass.selectedTheme?.dark??"auto")).toBe(mode==="auto"?"auto":mode==="dark");
    }
    await page.locator("home-assistant").evaluate(e=>e.dispatchEvent(new CustomEvent("settheme",{detail:{dark:true},bubbles:true,composed:true})));
    await expect(row.locator('[data-mode="dark"]')).toHaveAttribute("aria-pressed","true");
    await page.setViewportSize({width:390,height:844});
    await expect(row).toBeVisible();
    await expect.poll(()=>row.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth+1})).toBe(true);
    await row.locator('[data-mode="light"]').focus();
    await page.keyboard.press("Enter");
    await expect(row.locator('[data-mode="light"]')).toHaveAttribute("aria-pressed","true");
    await prefs({});
    await expect(row).toHaveCount(0);
    await expect(radio).toBeVisible();
  }finally{
    await page.locator("home-assistant").evaluate((e,initial)=>e.dispatchEvent(new CustomEvent("settheme",{detail:{...initial,dark:initial.dark},bubbles:true,composed:true})),initial);
  }
});
