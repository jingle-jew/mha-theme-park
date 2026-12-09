import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {chooseColor,expectSwatch} from "./visual-controls";
test("new and reset profiles start suspended, saving dormant values requires explicit activation",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const before=await ws.call<any>({type:"mha_theme_park/get"});
  const prior=before.documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:prior?.revision??0,entries:{}});
    const editor=page.locator("mha-theme-park-editor"),toggle=editor.locator("ha-switch#module-suspension");
    const title=editor.locator(".module-state h2");
    for(const module of ["cards","sidebar","header","tabs","palette","shapes","background","charts","gauges","global","screensaver","animations","advanced"]){
      await page.goto("/mha-theme-park/"+module);
      await expect(toggle).toBeVisible();
      await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(false);
      if(module==="header"||module==="tabs"){
        await expect(editor.locator(".module-state h2")).toHaveText(["En-tête","Onglets"]);
        await expect.poll(()=>editor.locator("#tabs-module-suspension").evaluate((e:any)=>e.checked)).toBe(false);
      }else await expect(title).toHaveText(({cards:"Cartes",sidebar:"Barre latérale",palette:"Palette",shapes:"Mise en forme",background:"Arrière-plan",charts:"Graphiques",gauges:"Jauges",global:"Global",screensaver:"Écran de veille",animations:"Animations",advanced:"Avancé"} as Record<string,string>)[module]!);
    }
    await page.goto("/mha-theme-park/palette");
    await chooseColor(page,"palette.primary","#123456");
    await expect(title).toHaveText("Palette");
    await expectSwatch(page,"palette.primary","#123456");
    await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect.poll(async()=> (await read()).entries["module.palette.suspended"]?.value).toBe(false);
    await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#123456");
    await page.reload();
    await expect(title).toHaveText("Palette");
    await expectSwatch(page,"palette.primary","#123456");
    await toggle.click();
    await expect(title).toHaveText("Palette");
    await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect.poll(async()=> (await read()).entries["module.palette.suspended"]?.value).toBe(true);
    await editor.getByRole("button",{name:"Réinitialiser ce module",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect(title).toHaveText("Palette");
    await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect.poll(async()=> (await read()).entries).toEqual({"module.palette.suspended":{value:true,apply:"frontend"}});
    await toggle.click();await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect.poll(async()=> (await read()).entries["module.palette.suspended"]?.value).toBe(false);
    const snapshot=await ws.call<any>({type:"mha_theme_park/get"});
    await ws.call({type:"mha_theme_park/reset_all",owner:"personal",revisions:Object.fromEntries(snapshot.documents.filter((d:any)=>d.owner==="personal").map((d:any)=>[d.dashboard,d.revision]))});
    await page.reload();
    await expect(title).toHaveText("Palette");
    expect((await read()).entries).toEqual({});
  }finally{
    const current=await read();
    if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:prior?.entries??{}});
    ws.close();
  }
});
