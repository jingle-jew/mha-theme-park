import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("home rows share native settings motion and respect animation preferences",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const e=(value:any)=>({value,apply:"frontend"});
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const values={"module.animations.suspended":e(false),"animations.sidebarItems":e(true),"animations.settingsItems":e(true),"animations.duration":e(240)};
  try{
    await put(values);
    await page.goto("/mha-theme-park");
    const row=page.locator('mha-theme-park-editor ha-list-item-button[data-mha-page="palette"]');
    const children=["start","headline","supporting-text"].map(slot=>row.locator('[slot="'+slot+'"]'));
    const end=row.locator('[slot="end"]');
    await expect(row).toBeVisible();
    await expect(children[1]!).toHaveText("Palette");
    await expect(children[2]!).toContainText("Couleurs");
    for(const child of children)await expect(child).toHaveCSS("transition-duration","0.24s");
    await row.hover();
    for(const child of children)await expect(child).toHaveCSS("transform","matrix(1, 0, 0, 1, 3, 0)");
    await expect(end).toHaveCSS("transform","none");
    await page.locator("mha-theme-park-editor .category-title").first().hover();
    for(const child of children)await expect(child).toHaveCSS("transform","none");
    await row.hover();
    await page.emulateMedia({reducedMotion:"reduce"});
    for(const child of children)await expect(child).toHaveCSS("transform","none");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await expect(children[0]!).toHaveCSS("transform","matrix(1, 0, 0, 1, 3, 0)");
    await put({...values,"animations.duration":e(420)});
    await expect(children[0]!).toHaveCSS("transition-duration","0.42s");
    await put({...values,"animations.settingsItems":e(false)});
    for(const child of children)await expect(child).toHaveCSS("transform","none");
    const sidebar=page.locator("ha-sidebar ha-list-item-button").first();
    await sidebar.hover();
    await expect(sidebar.locator(":scope > :is(ha-icon,ha-svg-icon,.item-text)").first()).toHaveCSS("transform","matrix(1, 0, 0, 1, 3, 0)");
    await put(values);
    await row.hover();
    await expect(children[0]!).toHaveCSS("transform","matrix(1, 0, 0, 1, 3, 0)");
    await put({...values,"module.animations.suspended":e(true)});
    for(const child of children)await expect(child).toHaveCSS("transform","none");
    await row.click();
    await expect(page).toHaveURL(/\/mha-theme-park\/palette$/);
    await page.getByRole("button",{name:"Retour à MHA Theme Park",exact:true}).click();
    await expect(row).toBeVisible();
  }finally{await put(old?.entries??{});ws.close();}
});
