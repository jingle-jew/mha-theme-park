import { gaugesAvailable } from "../../frontend/src/modules/availability";
import {localLab} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {chooseColor,expectSwatch} from "./visual-controls";

test("new and reset devices start suspended and retain dormant overrides until activated",async({page})=>{
  test.setTimeout(120000);
  const auth=await login(),ws=await connect(auth);
  const server=await ws.call({type:"mha_theme_park/get"});
  const {read,write}=await localLab(page,auth,ws);
  const editor=page.locator("mha-theme-park-editor");
  const toggle=editor.locator("#module-suspension");
  const checked=()=>toggle.evaluate((e:any)=>e.checked);
  const primary=editor.locator('[data-setting="palette.primary"]');
  try{
    await write({});
    for(const id of ["cards","sidebar","header","tabs","palette","shapes","background","charts",...(gaugesAvailable?["gauges"]:[]),"global","screensaver","animations","advanced"]){
      await page.goto("/mha-theme-park/"+id);
      await expect(toggle).toBeVisible();
      await expect.poll(checked).toBe(false);
      await expect(editor.locator("[data-setting]")).toHaveCount(0);
      if(id==="header"||id==="tabs")
        await expect.poll(()=>editor.locator("#tabs-module-suspension").evaluate((e:any)=>e.checked)).toBe(false);
    }
    expect((await read()).entries).toEqual({});
    await page.goto("/mha-theme-park/palette");
    await expect(primary).toHaveCount(0);
    await toggle.click();
    await expect(primary).toBeVisible();
    await chooseColor(page,"palette.primary","#123456");
    await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#123456");
    await page.reload();
    await expectSwatch(page,"palette.primary","#123456");
    await toggle.click();
    await expect(primary).toHaveCount(0);
    await expect.poll(async()=> (await read()).entries["module.palette.suspended"]?.value).toBe(true);
    expect((await read()).entries["palette.primary"]?.value).toBe("#123456");
    await toggle.click();
    await expectSwatch(page,"palette.primary","#123456");
    await editor.getByRole("button",{name:"Réinitialiser ce module",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await read()).entries).toEqual({"module.palette.suspended":{value:true,apply:"frontend"}});
    await expect(primary).toHaveCount(0);
    await page.goto("/mha-theme-park/diagnostics");
    await editor.getByRole("button",{name:"Réinitialiser cet appareil",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await read()).entries).toEqual({});
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(server);
  }finally{ws.close();}
});
