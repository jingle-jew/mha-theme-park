import {localLab} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("combined header and tabs page preserves independent preferences",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const {read,write:put}=await localLab(page,auth,ws);
  const old=await read();
  const e=(value:any,apply:"frontend"|"dashboards"="frontend")=>({value,apply});
  const initial={"module.header.suspended":e(false),"module.tabs.suspended":e(true),"header.divider":e(false),"tabs.style":e("pills","dashboards"),"title.visible":e(false,"dashboards"),"cards.opacity":e(72)};
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor");
  const header=editor.locator("#module-suspension"),tabs=editor.locator("#tabs-module-suspension");
  const checked=(el:any)=>el.evaluate((e:any)=>e.checked);
  try{
    await put(initial);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:850});
      await page.goto("/mha-theme-park");
      const item=editor.locator('[data-mha-page="header"]');
      await expect(item).toContainText("En-tête et onglets");
      await expect(item.locator('[slot="supporting-text"]')).toHaveText(/ · Activé$/);
      await expect(editor.locator('[data-mha-page="tabs"]')).toHaveCount(0);
      await item.click();
      await expect(page).toHaveURL(/\/mha-theme-park\/header$/);
      await expect(editor.locator(".module-state h2")).toHaveText(["En-tête","Onglets"]);
      await expect(editor.locator(".preview,[data-preview]")).toHaveCount(0);
      await expect(editor.locator('[data-setting="header.divider"]')).toBeVisible();
      await expect(editor.locator('[data-setting="tabs.style"]')).toHaveCount(0);
      await expect(editor.locator('[data-setting="title.visible"]')).toHaveCount(0);
      await expect.poll(()=>checked(header)).toBe(true);
      await expect.poll(()=>checked(tabs)).toBe(false);
      expect((await read()).entries).toEqual(initial);
      await page.goto("/mha-theme-park/tabs");
      await expect(editor.locator(".module-state h2")).toHaveText(["En-tête","Onglets"]);
      await expect.poll(()=>editor.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
    }
    await tabs.click();
    await expect(editor.locator('[data-setting="title.visible"]')).toBeVisible();
    await editor.locator('[data-setting="title.visible"] ha-switch').click();
    await expect.poll(async()=> (await read()).entries["title.visible"]).toEqual(e(true,"dashboards"));
    await expect.poll(async()=> (await read()).entries["module.tabs.suspended"]?.value).toBe(false);
    await expect.poll(()=>checked(tabs)).toBe(true);
    await header.click();
    await expect.poll(async()=> (await read()).entries["module.header.suspended"]?.value).toBe(true);
    await expect.poll(()=>checked(tabs)).toBe(true);
    await editor.getByRole("button",{name:"Réinitialiser les onglets",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await read()).entries).toEqual({"module.header.suspended":e(true),"module.tabs.suspended":e(true),"header.divider":e(false),"cards.opacity":e(72)});
    await header.click();
    await expect.poll(()=>checked(header)).toBe(true);
    await editor.getByRole("button",{name:"Réinitialiser l’en-tête",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await read()).entries).toEqual({"module.header.suspended":e(true),"module.tabs.suspended":e(true),"cards.opacity":e(72)});
  }finally{await put(old?.entries??{});ws.close();}
});
