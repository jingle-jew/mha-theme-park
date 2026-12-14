import {expect,test} from "@playwright/test";
import {login} from "../lab/provision.mjs";
import {readLocal} from "./local-preferences";

for (const [tab,key,path,title] of [
  ["sidebar","icons.sidebar","lab-main","MHA Lab"],
  ["global","icons.settings","config/integrations","Appareils et services"],
] as const) {
  test(`${tab} native icon picker supports custom packs and clearing`, async ({page}) => {
    await page.addInitScript(auth=>{
      localStorage.setItem("hassTokens",JSON.stringify(auth));
      Object.assign(window,{customIcons:{ios:{
        getIcon:async()=>({path:"M0 0h10v10z"}),
        getIconList:async()=>[{name:"09-circle-fill"}],
      }}});
    },await login());
    await page.goto("/mha-theme-park/"+tab);
    await page.locator("#module-suspension").click();
    const row=page.locator(`.icon-row[data-path="${path}"]`);
    const picker=row.locator("ha-icon-picker");
    const field=row.locator(":scope > ha-input input");
    const nameKey="names."+key.split(".")[1];
    const names=async()=> (await readLocal(page)).entries[nameKey]?.value;
    await expect(field).toHaveAttribute("placeholder",title);
    const description=page.getByText("Personnalisez le nom et l’icône des tuiles de la page Paramètres de Home Assistant.",{exact:true});
    if (tab==="global") await expect(description).toBeVisible();
    else await expect(description).toHaveCount(0);
    await field.fill("Ma maison");
    await expect.poll(names).toEqual({[path]:"Ma maison"});
    await expect(picker).toHaveJSProperty("required",false);
    await picker.click();
    await page.getByPlaceholder(/Rechercher/).last().fill("ios:09");
    await page.getByText("ios:09-circle-fill",{exact:true}).first().click();
    const saved=async()=> (await readLocal(page)).entries[key]?.value;
    await expect.poll(saved).toEqual({[path]:"ios:09-circle-fill"});
    await page.goto(tab==="global"?"/config":"/lab-main");
    const menu=page.locator(tab==="global"?"ha-config-navigation-list":"ha-sidebar");
    await expect(menu.locator("ha-icon[data-mha-owned]").first()).toHaveJSProperty("icon","ios:09-circle-fill");
    await expect(menu.getByText("Ma maison",{exact:true}).first()).toBeVisible();
    await page.goto("/mha-theme-park/"+tab);
    await expect(field).toHaveValue("Ma maison");
    await expect(field).toHaveAttribute("placeholder",title);
    await expect(picker).toHaveJSProperty("value","ios:09-circle-fill");
    await row.locator("../..").screenshot({path:test.info().outputPath("desktop.png")});
    for (const width of [481,480,393,320]) {
      await page.setViewportSize({width,height:852});
      const name = await row.locator(":scope > ha-input").boundingBox();
      const icon = await row.locator(":scope > ha-selector").boundingBox();
      expect(name!.width / icon!.width).toBeCloseTo(width <= 480 ? 1.5 : 1/1.15, 2);
      if (width === 393) await row.screenshot({path:test.info().outputPath("iphone.png")});
    }
    await page.reload();
    await expect(picker).toHaveJSProperty("value","ios:09-circle-fill");
    await row.screenshot({path:test.info().outputPath("mobile.png")});
    expect(await row.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
    await picker.locator("ha-icon-button:visible").first().click({timeout:3000});
    await expect.poll(saved).toBeUndefined();
    await expect.poll(names).toEqual({[path]:"Ma maison"});
    await field.fill("");
    await expect.poll(names).toBeUndefined();
    await expect(field).toHaveAttribute("placeholder",title);
    await page.setViewportSize({width:1280,height:840});
    await page.goto(tab==="global"?"/config":"/lab-main");
    await expect(menu.getByText(title,{exact:true}).first()).toBeVisible();
    await expect(menu.locator("[data-mha-original-icon],ha-icon[data-mha-owned]")).toHaveCount(0);
  });
}

for (const width of [393,1280]) {
  test(`Sidebar opens HA native reorder dialog at ${width}px without enabling customizations`, async ({page}) => {
    await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),await login());
    await page.setViewportSize({width,height:852});
    await page.goto("/mha-theme-park/sidebar");
    const button=page.getByRole("button",{name:"Réorganiser la barre latérale"});
    await expect(button).toBeVisible();
    const before=await readLocal(page);
    await button.click();
    const dialog=page.locator("dialog-edit-sidebar");
    await expect(dialog.getByText("MHA Lab",{exact:true}).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await readLocal(page)).toEqual(before);
  });
}
