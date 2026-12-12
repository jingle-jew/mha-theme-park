import { gaugesAvailable } from "../../frontend/src/modules/availability";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {chooseColor,expectSwatch} from "./visual-controls";

const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const toggle=(page:Page)=>editor(page).locator("#module-suspension");
const status=(page:Page)=>editor(page).locator(".module-footer [role=status]");
const state=(page:Page,key:string)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),key);

test("one-time migration, local auto-save, isolated browsers and local reset",async({page,browser})=>{
  test.setTimeout(120000);
  const tokens=await login(),ws=await connect(tokens);
  const user=await ws.call<{id:string}>({type:"auth/current_user"});
  const key="mha-theme-park:v2:"+user.id,legacyKey="mha-theme-park:v1:"+user.id;
  const server=await ws.call<any>({type:"mha_theme_park/get"});
  const legacy={revision:9,entries:{"palette.primary":{value:"#123456",apply:"frontend"},"module.palette.suspended":{value:true,apply:"frontend"},"screensaver.delay":{value:45,apply:"frontend"}}};
  const other=await browser.newContext();
  try{
    await page.addInitScript(({tokens,key,legacy})=>{localStorage.setItem("hassTokens",JSON.stringify(tokens));if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(legacy));},{tokens,key:legacyKey,legacy});
    await page.goto("/mha-theme-park/palette");
    await expect(toggle(page)).toBeVisible();
    await expect(page.locator('mha-theme-park-editor [data-setting="palette.primary"]')).toHaveCount(0);
    expect((await state(page,key)).entries["screensaver.delay"].value).toBe(45);
    await expect.poll(()=>toggle(page).evaluate((el:any)=>el.checked)).toBe(false);
    await toggle(page).click();
    await expect.poll(async()=> (await state(page,key)).entries["module.palette.suspended"].value).toBe(false);
    await expectSwatch(page,"palette.primary","#123456");
    await chooseColor(page,"palette.primary","#abcdef");
    await expect.poll(async()=> (await state(page,key)).entries["palette.primary"].value).toBe("#abcdef");
    await expect(status(page)).toHaveText("Modifications enregistrées");
    await page.reload();
    await expectSwatch(page,"palette.primary","#abcdef");
    await expect.poll(()=>toggle(page).evaluate((el:any)=>el.checked)).toBe(true);
    const second=await other.newPage();
    await second.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),tokens);
    await second.goto("/mha-theme-park/palette");
    await expect(toggle(second)).toBeVisible();
    const secondOriginal=await state(second,key);
    expect(secondOriginal.entries["palette.primary"]?.value).not.toBe("#abcdef");
    await page.goto("/mha-theme-park");
    await expect(editor(page).locator('[data-mha-page="portee"]')).toHaveCount(0);
    await expect(editor(page).locator(".native-scope-button,.scope-button")).toHaveCount(0);
    await page.goto("/mha-theme-park/scope");
    await expect(editor(page).locator('[data-mha-page="charts"]')).toBeVisible();
    await page.goto("/mha-theme-park/diagnostics");
    await editor(page).getByRole("button",{name:"Suspendre sur cet appareil",exact:true}).click();
    await editor(page).getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await state(page,key)).enabled).toBe(false);
    expect(await state(second,key)).toEqual(secondOriginal);
    await editor(page).getByRole("button",{name:"Réactiver sur cet appareil",exact:true}).click();
    await editor(page).getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await state(page,key)).enabled).toBe(true);
    await editor(page).getByRole("button",{name:"Réinitialiser cet appareil",exact:true}).click();
    await editor(page).getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await state(page,key)).entries).toEqual({});
    await page.reload();
    await page.goto("/mha-theme-park/palette");
    await expect.poll(()=>toggle(page).evaluate((el:any)=>el.checked)).toBe(false);
    expect((await state(page,key)).entries).toEqual({});
    expect(await state(page,legacyKey)).toEqual(legacy);
    expect(await state(second,key)).toEqual(secondOriginal);
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(server);
    await expect(ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:0,entries:{}})).rejects.toThrow(/Unknown command/i);
  }finally{await other.close();ws.close();}
});

test("activation across every module persists only local suspension flags",async({page})=>{
  test.setTimeout(120000);
  const tokens=await login(),ws=await connect(tokens);
  const {localLab}=await import("./local-preferences");
  const {read}=await localLab(page,tokens,ws);
  try{
    for(const id of ["cards","sidebar","header","palette","shapes","background","charts",...(gaugesAvailable?["gauges"]:[]),"global","screensaver","animations","advanced"]){
      await page.goto("/mha-theme-park/"+id);
      await expect(toggle(page)).toBeVisible();
      await expect.poll(()=>toggle(page).evaluate((el:any)=>el.checked)).toBe(false);
      await toggle(page).click();
      await expect.poll(async()=> (await read()).entries["module."+id+".suspended"]?.value).toBe(false);
      await expect.poll(()=>toggle(page).evaluate((el:any)=>el.checked)).toBe(true);
      if(id==="header"){
        await editor(page).locator("#tabs-module-suspension").click();
        await expect.poll(async()=> (await read()).entries["module.tabs.suspended"]?.value).toBe(false);
      }
    }
    const entries=(await read()).entries;
    expect(Object.keys(entries)).toHaveLength(gaugesAvailable?13:12);
    expect(Object.keys(entries).every(k=>k.startsWith("module."))).toBe(true);
  }finally{ws.close();}
});
