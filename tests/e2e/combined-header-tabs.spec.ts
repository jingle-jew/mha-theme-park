import type {Entries} from "../../frontend/src/registry";
import {readFileSync} from "node:fs";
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

test("mobile headers keep native actions and suppress the clock without losing desktop preferences",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    const {read,write}=await localLab(page,auth,ws);
    const hasClock=Object.hasOwn(JSON.parse(readFileSync(new URL("../../custom_components/mha_theme_park/registry.json",import.meta.url),"utf8")),"header.clock");
    const entries:Entries={
      "module.header.suspended":{value:false,apply:"frontend"},
      "header.actions":{value:true,apply:"dashboards"},
    };
    if(hasClock){
      entries["header.clock"]={value:true,apply:"frontend"};
      entries["header.clockDate"]={value:true,apply:"frontend"};
    }
    await write(entries);
    await page.goto("/mha-theme-park/header");
    const editor=page.locator("mha-theme-park-editor");
    const actions=editor.locator('[data-setting="header.actions"]');
    const clock=page.locator("button[data-mha-header-clock]");
    for(const width of [1280,390,1280]){
      await page.setViewportSize({width,height:844});
      await expect(editor.locator('[data-setting="header.divider"]')).toBeVisible();
      await expect(actions).toHaveCount(width===390?0:1);
      if(hasClock && width!==390){
        await expect(editor.locator('[data-setting="header.clockDate"]')).toBeVisible();
        if(await editor.locator("ha-top-app-bar-fixed").count())await expect(clock).toBeVisible();
      }else{
        await expect(editor.locator('[data-setting^="header.clock"], [data-section="section.date"], [data-section="section.time"]')).toHaveCount(0);
        await expect(clock).toHaveCount(0);
      }
    }
    await page.goto("/lab-main/main");
    await expect(page.locator("[data-mha-action-trigger]")).toBeVisible();
    if(hasClock)await expect(clock).toBeVisible();
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator("[data-mha-action-trigger], [data-mha-header-clock]")).toHaveCount(0);
    await page.addInitScript(()=>Object.defineProperty(navigator,"userAgent",{get:()=>"Mozilla/5.0 (Linux; Android 15) Mobile"}));
    await page.setViewportSize({width:844,height:390});
    await page.goto("/mha-theme-park/header");
    await expect(editor.locator('[data-setting="header.divider"]')).toBeVisible();
    await expect(actions).toHaveCount(0);
    await expect(editor.locator('[data-setting^="header.clock"]')).toHaveCount(0);
    await page.goto("/lab-main/main");
    await expect(page.locator("hui-root .toolbar .action-items")).toBeVisible();
    await expect(page.locator("[data-mha-action-trigger], [data-mha-header-clock]")).toHaveCount(0);
    expect((await read()).entries).toEqual(entries);
  }finally{ws.close();}
});
