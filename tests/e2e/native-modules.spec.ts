import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const field=(page:Page,id:string)=>editor(page).locator(`[data-setting="${id}"]`);
const input=(page:Page,id:string)=>field(page,id).locator("ha-input").filter({hasNot:page.locator("input[type=color]")}).locator("input");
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
    for(const id of ["cards","sidebar","header","tabs","palette","shapes","background","charts","gauges","global","wall","advanced"]){
      await page.goto("/mha-theme-park/"+id);
      await expect(editor(page).locator("ha-select[id=module-suspension]")).toBeVisible();
      await expect(editor(page).locator(".module-section ha-card").first()).toBeVisible();
      await expect(editor(page).locator("ha-select[id=preview-dashboard]")).toBeVisible();
      await expect(button(page,"Enregistrer")).toBeDisabled();
      if(id!=="advanced"){
        await expect(editor(page).locator("ha-settings-row[data-setting]").first()).toBeVisible();
        await expect(editor(page).locator(".native-settings > .fallback-setting")).toHaveCount(0);
      }
      if(id==="wall"){
        await expect(editor(page).locator("ha-selector-time").first()).toBeAttached();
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
    const radius=input(page,"shape.cards");
    await expect(radius).toBeVisible();
    const original=await radius.inputValue();
    await radius.fill("abc");
    await expect(field(page,"shape.cards").getByText("Valeur invalide.")).toBeVisible();
    await expect(button(page,"Enregistrer")).toBeDisabled();
    await radius.fill("0");
    await expect(radius).toHaveValue("0");
    await expect(button(page,"Enregistrer")).toBeEnabled();
    await button(page,"Rond").click();
    await expect(radius).toHaveValue("30");
    await button(page,"Annuler").click();
    await expect(radius).toHaveValue(original);
    await page.goto("/mha-theme-park/charts");
    await button(page,"Barres verticales").click();
    await choose(page,"charts.barInterval","240");
    await expect.poll(()=>field(page,"charts.barInterval").locator("ha-select[id=\"charts.barInterval\"]").evaluate((el:any)=>el.value)).toBe("240");
    await choose(page,"module-suspension","paused");
    await expect(editor(page).getByRole("heading",{name:"Suspendu",exact:true})).toBeVisible();
    await button(page,"Annuler").click();
    await page.goto("/mha-theme-park/palette");
    const color=field(page,"palette.primary").locator("ha-input").nth(1).locator("input");
    await expect(color).toBeVisible();
    const old=await color.inputValue();
    await color.fill("#12345678");
    await expect(color).toHaveValue("#12345678");
    await expect(button(page,"Enregistrer")).toBeEnabled();
    await button(page,"Annuler").click();
    await expect(color).toHaveValue(old);
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
