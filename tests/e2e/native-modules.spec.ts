import {swatch,chooseColor,expectSwatch,visualSlider} from "./visual-controls";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const field=(page:Page,id:string)=>editor(page).locator(`[data-setting="${id}"]`);
const button=(page:Page,name:string)=>editor(page).getByRole("button",{name,exact:true});
async function choose(page:Page,id:string,value:string){
  const select=editor(page).locator(`ha-select[id="${id}"]`);
  await select.click();
  const index=await select.locator("ha-dropdown-item").evaluateAll((items,v)=>items.findIndex((item:any)=>item.value===v),value);
  expect(index).toBeGreaterThanOrEqual(0);
  await select.locator("ha-dropdown-item").nth(index).click();
}
test.beforeEach(async({page})=>{
  const tokens=await login();
  await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
});
test("all twelve module pages use native composition without storing defaults",async({page})=>{
  test.setTimeout(90000);
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    for(const id of ["cards","sidebar","header","tabs","palette","shapes","background","charts","gauges","global","screensaver","advanced"]){
      await page.goto("/mha-theme-park/"+id);
      await expect(editor(page).locator("ha-switch[id=module-suspension]")).toBeVisible();
      await expect(editor(page).locator(".module-section ha-card").first()).toBeVisible();
      if(id!=="screensaver")await expect(editor(page).locator("ha-select[id=preview-dashboard]")).toBeVisible();
      await expect(button(page,"Enregistrer")).toHaveCount(0);
      if(id!=="advanced"){
        await expect(editor(page).locator("ha-settings-row[data-setting]").first()).toBeVisible();
        await expect(editor(page).locator(".native-settings > .fallback-setting")).toHaveCount(0);
      }
      if(id==="screensaver"){
        await expect(editor(page).getByRole("button",{name:"Aperçu de la veille"})).toBeVisible();
        await expect(editor(page).locator("ha-selector-entity")).toBeAttached();
      }
    }
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("native controls preserve inherited values, validation, presets and draft boundaries",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/shapes");
    const radius=visualSlider(page,"shape.cards");
    await expect(radius).toBeVisible();
    const original=await radius.getAttribute("aria-valuenow");
    await radius.press("End");
    await radius.press("Home");
    await expect(radius).toHaveAttribute("aria-valuenow","0");
    await expect(button(page,"Enregistrer")).toBeEnabled();
    await visualSlider(page,"shape-preset").press("End");
    await expect(radius).toHaveAttribute("aria-valuenow","30");
    await button(page,"Annuler").click();
    await expect(radius).toHaveAttribute("aria-valuenow",original!);
    await page.goto("/mha-theme-park/charts");
    await button(page,"Barres verticales").click();
    await choose(page,"charts.barInterval","240");
    await expect.poll(()=>field(page,"charts.barInterval").locator("ha-select[id=\"charts.barInterval\"]").evaluate((el:any)=>el.value)).toBe("240");
    await editor(page).locator("ha-switch[id=module-suspension]").click();
    await expect(editor(page).getByRole("heading",{name:"Activer ce module",exact:true})).toBeVisible();
    await button(page,"Annuler").click();
    await page.goto("/mha-theme-park/palette");
    const color=swatch(page,"palette.primary").locator("span");
    await expect(color).toBeVisible();
    const old=await color.evaluate(e=>getComputedStyle(e).backgroundColor);
    await chooseColor(page,"palette.primary","#12345680");
    await expectSwatch(page,"palette.primary","#12345680");
    await expect(button(page,"Enregistrer")).toBeEnabled();
    await button(page,"Annuler").click();
    await expect(color).toHaveCSS("background-color",old);
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
