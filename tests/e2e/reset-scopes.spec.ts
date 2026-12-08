import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
test("personal resets suspend inherited shapes and local screen saver without individual reset buttons",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const before=await ws.call<any>({type:"mha_theme_park/get"});
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents;
  const put=async(owner:string,entries:any)=>{const docs=await read();const old=docs.find((d:any)=>d.owner===owner&&d.dashboard==="");return ws.call({type:"mha_theme_park/put",owner,dashboard:"",revision:old?.revision??0,entries});};
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor"),title=editor.locator(".module-state h2"),toggle=editor.locator("#module-suspension");
  const shared={"shape.cards":{value:"30px",apply:"frontend"}};
  try{
    await put("shared",shared);await put("personal",{"shape.buttons":{value:"20px",apply:"frontend"}});
    await page.goto("/mha-theme-park/shapes");
    await expect(title).toHaveText("Désactiver ce module");
    await expect(editor.locator(".module-state ha-icon-button")).toHaveCount(0);
    await expect(editor.locator(".setting-tools ha-icon-button")).toHaveCount(0);
    await expect(editor.getByRole("button",{name:"Réinitialiser ce module",exact:true})).toBeVisible();
    await page.goto("/mha-theme-park/screensaver");
    await expect(toggle).toBeVisible();
    if(!await toggle.evaluate((e:any)=>e.checked)){await toggle.click();await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");}
    await expect(title).toHaveText("Désactiver ce module");
    await page.goto("/mha-theme-park/portee");
    await editor.getByRole("button",{name:"Réinitialiser tous les profils de ce propriétaire",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect.poll(async()=> (await read()).find((d:any)=>d.owner==="personal"&&d.dashboard==="")?.entries["module.shapes.suspended"]?.value).toBe(true);
    await expect(editor.getByRole("status")).toContainText("Préférences réinitialisées");
    for(const id of ["shapes","screensaver"]){
      await page.goto("/mha-theme-park/"+id);
      await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(false);
    }
    expect((await read()).find((d:any)=>d.owner==="shared"&&d.dashboard==="").entries).toEqual(shared);
    // Re-enable the screen saver, then exercise the staged profile reset even when
    // all server-side flags already match the desired reset state.
    await toggle.click();await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect(title).toHaveText("Désactiver ce module");
    await page.goto("/mha-theme-park/portee");
    await editor.getByRole("button",{name:"Tout réinitialiser dans ce profil",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect(editor.getByRole("status")).toContainText("Modifications enregistrées");
    await page.goto("/mha-theme-park/screensaver");
    await expect(title).toHaveText("Activer ce module");
    await page.goto("/mha-theme-park/shapes");
    await expect(title).toHaveText("Activer ce module");
    await toggle.click();await expect(editor.locator(".module-footer [role=status]")).toHaveText("Modifications enregistrées");
    await expect(title).toHaveText("Désactiver ce module");
  }finally{
    for(const owner of ["shared","personal"]){
      const old=before.documents.find((d:any)=>d.owner===owner&&d.dashboard==="");
      await put(owner,old?.entries??{});
    }
    ws.close();
  }
});
