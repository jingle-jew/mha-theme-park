import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {localLab} from "./local-preferences";
test("module resets are independent; device reset clears all local overrides",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const server=await ws.call({type:"mha_theme_park/get"});
 const {read,write}=await localLab(page,auth,ws);
 const e=(value:string|number|boolean)=>({value,apply:"frontend" as const});
 const prefs={"shape.cards":e("30px"),"shape.buttons":e("20px"),"screensaver.delay":e(45),"module.screensaver.suspended":e(false)};
 const editor=page.locator("mha-theme-park-editor"),toggle=editor.locator("#module-suspension");
 // This test checks persistence, not the language of the native editor.
 const confirm=()=>editor.getByRole("button",{name:/^(Confirmer|Confirm)$/}).click();
 try{
  await write(prefs);
  await page.goto("/mha-theme-park/shapes");
  await expect(editor.locator(".setting-tools ha-icon-button")).toHaveCount(0);
  await editor.getByRole("button",{name:/^(Réinitialiser ce module|Reset this module)$/}).click();
  await confirm();
  await expect.poll(async()=> (await read()).entries).toEqual({"module.shapes.suspended":e(true),"screensaver.delay":e(45),"module.screensaver.suspended":e(false)});
  await expect.poll(()=>toggle.evaluate((el:any)=>el.checked)).toBe(false);
  await page.goto("/mha-theme-park/screensaver");
  await expect.poll(()=>toggle.evaluate((el:any)=>el.checked)).toBe(true);
  await page.goto("/mha-theme-park/diagnostics");
  await editor.getByRole("button",{name:/^(Réinitialiser cet appareil|Reset this device)$/}).click();
  await confirm();
  await expect.poll(async()=> (await read()).entries).toEqual({});
  for(const id of ["shapes","screensaver"]){
   await page.goto("/mha-theme-park/"+id);
   await expect.poll(()=>toggle.evaluate((el:any)=>el.checked)).toBe(false);
  }
  expect(await ws.call({type:"mha_theme_park/get"})).toEqual(server);
 }finally{ws.close();}
});
