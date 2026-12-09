import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {visualSlider,setVisualSlider,chooseColor} from "./visual-controls";
test("automatic activation, queued saves, independent animations and resets",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents;
  const before=await read();
  const put=async(owner:string,entries:any)=>{const old=(await read()).find((d:any)=>d.owner===owner&&d.dashboard==="");return ws.call({type:"mha_theme_park/put",owner,dashboard:"",revision:old?.revision??0,entries});};
  const personal=async()=> (await read()).find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const saved=async(key:string,value:unknown)=>expect.poll(async()=> (await personal())?.entries[key]?.value).toEqual(value);
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor"),toggle=editor.locator("#module-suspension"),title=editor.locator(".module-state h2");
  const status=editor.locator(".module-footer [role=status]");
  try{
    await put("shared",{"shape.cards":{value:"30px",apply:"frontend"}});
    await put("personal",{});
    await page.goto("/mha-theme-park/animations");
    await expect(title).toHaveText("Animations");
    await expect(editor.getByRole("button",{name:"Enregistrer",exact:true})).toHaveCount(0);
    await setVisualSlider(visualSlider(page,"animations.duration"),240);
    await expect(title).toHaveText("Animations");
    await saved("animations.duration",240);
    await saved("module.animations.suspended",false);
    await expect(status).toHaveText("Modifications enregistrées");
    await page.goto("/config/dashboard");
    const sidebar=page.locator("ha-sidebar ha-list-item-button").first();
    const child=sidebar.locator(":scope > :is(ha-icon,ha-svg-icon,.item-text)").first();
    await expect(child).toBeVisible();
    await sidebar.hover();
    await expect.poll(()=>child.evaluate(e=>getComputedStyle(e).transform)).toBe("matrix(1, 0, 0, 1, 3, 0)");
    await expect(child).toHaveCSS("transition-duration","0.24s");
    await page.emulateMedia({reducedMotion:"reduce"});
    await expect.poll(()=>child.evaluate(e=>getComputedStyle(e).transform)).toBe("none");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.goto("/mha-theme-park/animations");
    await toggle.click();await saved("module.animations.suspended",true);
    await saved("animations.duration",240);
    await page.goto("/mha-theme-park/palette");
    await chooseColor(page,"palette.primary","#123456");
    await saved("palette.primary","#123456");
    await saved("module.palette.suspended",false);
    await toggle.click();await saved("module.palette.suspended",true);
    await saved("palette.primary","#123456");
    await page.goto("/mha-theme-park/cards");
    const slider=visualSlider(page,"cards.opacity");
    await expect(slider).toBeVisible();
    await slider.evaluate(el=>{let host=el.getRootNode() as ShadowRoot;while(host.host.localName!=="ha-slider")host=host.host.getRootNode() as ShadowRoot;host.host.dispatchEvent(new PointerEvent("pointerdown",{pointerId:4,bubbles:true,composed:true}));});
    await setVisualSlider(slider,20);await setVisualSlider(slider,35);
    await page.waitForTimeout(450);
    expect((await personal()).entries["cards.opacity"]).toBeUndefined();
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent("pointerup",{pointerId:4})));
    await saved("cards.opacity",35);
    await saved("module.cards.suspended",false);
    await setVisualSlider(slider,40);
    // Internal navigation must flush a pending value.
    await editor.getByRole("button",{name:"Retour à Theme Park",exact:true}).click();
    await saved("cards.opacity",40);
    await page.goto("/mha-theme-park/screensaver");
    await expect(toggle).toBeVisible();if(!await toggle.evaluate((e:any)=>e.checked))await toggle.click();
    await expect(status).toHaveText("Modifications enregistrées");
    await page.goto("/mha-theme-park/portee");
    await editor.getByRole("button",{name:"Tout réinitialiser dans ce profil",exact:true}).click();
    await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
    await saved("module.animations.suspended",true);
    await expect(status).toHaveText("Modifications enregistrées");
    for(const id of ["shapes","screensaver","animations"]){await page.goto("/mha-theme-park/"+id);await expect(title).toHaveText(({shapes:"Mise en forme",screensaver:"Écran de veille",animations:"Animations"} as Record<string,string>)[id]!);}
    expect((await read()).find((d:any)=>d.owner==="shared"&&d.dashboard==="").entries).toEqual({"shape.cards":{value:"30px",apply:"frontend"}});
  }finally{
    for(const owner of ["shared","personal"]){const old=before.find((d:any)=>d.owner===owner&&d.dashboard==="");await put(owner,old?.entries??{});}
    ws.close();
  }
});
