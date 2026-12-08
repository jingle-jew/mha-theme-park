import {expect,test,type Locator} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
async function rect(l:Locator){return l.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}})}
test("save actions stay visible below sticky preview and become a mobile pending banner",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const prior=(await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try {
    await page.setViewportSize({width:1440,height:840});
    await page.goto("/mha-theme-park/header");
    const editor=page.locator("mha-theme-park-editor"),footer=editor.locator(".module-footer");
    const preview=editor.locator(".preview-content"),save=footer.getByRole("button",{name:"Enregistrer",exact:true}),cancel=footer.getByRole("button",{name:"Annuler",exact:true});
    const toggle=editor.locator('[data-setting="header.actions"] ha-switch');
    await expect(toggle).toBeVisible();
    const original=await toggle.evaluate((e:any)=>e.checked);
    const scroller=editor.locator("ha-top-app-bar-fixed .top-app-bar-fixed-adjust");
    for(const width of [1440,1024,768]){
      await page.setViewportSize({width,height:width===768?650:840});
      await expect(footer).toBeVisible();
      await expect(footer).toHaveCount(1);
      await expect(footer.getByRole("button",{name:/Importer/})).toHaveCount(0);
      await expect.poll(async()=>{const [f,p]=await Promise.all([rect(footer),rect(preview)]);return f.top>=p.bottom-1&&f.bottom<=(width===768?650:840)&&Math.abs(f.left-p.left)<2}).toBe(true);
      await toggle.click();
      await expect(footer).toHaveAttribute("data-pending","");
      await expect(save).toBeEnabled();
      await expect(footer.getByRole("status")).toContainText("Modifications non enregistrées");
      await scroller.evaluate(e=>e.scrollTop=e.scrollHeight);
      await expect.poll(async()=>{const r=await rect(save);return r.top>=0&&r.bottom<=(width===768?650:840)}).toBe(true);
      await cancel.click();
      await expect(save).toBeDisabled();
      await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(original);
    }
    for(const width of [390,320]){
      await page.setViewportSize({width,height:800});
      await expect(footer).toBeHidden();
      await toggle.click();
      await expect(footer).toBeVisible();
      await expect(footer).toHaveCSS("position","fixed");
      await expect.poll(async()=>{const r=await rect(footer);return r.left>=0&&r.right<=width&&r.bottom<=800&&r.bottom>=776}).toBe(true);
      await scroller.evaluate(e=>e.scrollTop=0);
      await expect.poll(async()=>{const r=await rect(save);return r.top>0&&r.bottom<=800}).toBe(true);
      if(width===390){await cancel.click();await expect(footer).toBeHidden();}
      else{
        await save.click();await expect(footer).toBeHidden();
        await expect.poll(async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="")?.entries["header.actions"]?.value).toBe(!original);
      }
    }
    await page.goto("/mha-theme-park/transfer");
    await expect(editor.locator(".module-footer")).toHaveCount(0);
    await expect(editor.locator(".native-transfer")).toBeVisible();
  }finally{
    const current=(await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
    if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:prior?.entries??{}});
    ws.close();
  }
});
