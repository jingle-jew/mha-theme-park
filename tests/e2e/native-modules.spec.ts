import { gaugesAvailable } from "../../frontend/src/modules/availability";
import {localLab} from "./local-preferences";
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
    const {read}=await localLab(page,auth,ws);
    for(const id of ["cards","sidebar","header","tabs","palette","shapes","background","charts",...(gaugesAvailable?["gauges"]:[]),"global","screensaver","advanced"]){
      await page.goto("/mha-theme-park/"+id);
      const toggle=editor(page).locator("#module-suspension");
      await expect(toggle).toBeVisible();
      if(!await toggle.evaluate((el:any)=>el.checked))await toggle.click();
      if(id==="header"||id==="tabs"){
        const tabs=editor(page).locator("#tabs-module-suspension");
        if(!await tabs.evaluate((el:any)=>el.checked))await tabs.click();
      }
      await expect(editor(page).locator(".module-section ha-card").first()).toBeVisible();
      await expect(editor(page).locator("#preview-dashboard,.module-test-actions")).toHaveCount(0);
      await expect(button(page,"Enregistrer")).toHaveCount(0);
      if(id!=="advanced"){
        await expect(editor(page).locator("ha-settings-row[data-setting]").first()).toBeVisible();
        await expect(editor(page).locator(".native-settings > .fallback-setting")).toHaveCount(0);
      }
      if(id==="screensaver"){
        await expect(editor(page).getByRole("button",{name:"Aperçu de la veille"})).toBeVisible();
        await expect(editor(page).locator('[data-setting="screensaver.clock"]')).toBeVisible();
      }
    }
    expect(Object.keys((await read()).entries).every(key=>key.startsWith("module."))).toBe(true);
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("native controls preserve inherited values, validation, presets and draft boundaries",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    const {read}=await localLab(page,auth,ws);
    await page.goto("/mha-theme-park/shapes");
    await editor(page).locator("#module-suspension").click();
    const radius=visualSlider(page,"shape.cards");
    await expect(radius).toBeVisible();
    await radius.press("End");
    await radius.press("Home");
    await expect(radius).toHaveAttribute("aria-valuenow","0");
    await expect.poll(async()=> (await read()).entries["shape.cards"]?.value).toBe("0px");
    await visualSlider(page,"shape-preset").press("End");
    await expect(radius).toHaveAttribute("aria-valuenow","30");
    await expect.poll(async()=> (await read()).entries["shape.cards"]?.value).toBe("30px");
    await page.goto("/mha-theme-park/charts");
    await editor(page).locator("#module-suspension").click();
    await button(page,"Barres verticales").click();
    await choose(page,"charts.barInterval","240");
    await expect.poll(()=>field(page,"charts.barInterval").locator("ha-select[id=\"charts.barInterval\"]").evaluate((el:any)=>el.value)).toBe("240");
    const chartsToggle=editor(page).getByRole("switch",{name:"Graphiques",exact:true});
    await expect(chartsToggle).toBeChecked();
    await chartsToggle.press("Space");
    await expect(chartsToggle).not.toBeChecked();
    await expect(field(page,"charts.barInterval")).toHaveCount(0);
    await expect.poll(async()=> (await read()).entries["charts.barInterval"]?.value).toBe("240");
    await page.goto("/mha-theme-park/palette");
    await editor(page).locator("#module-suspension").click();
    const color=swatch(page,"palette.primary").locator("span");
    await expect(color).toBeVisible();
    await chooseColor(page,"palette.primary","#12345680");
    await expectSwatch(page,"palette.primary","#12345680");
    await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#12345680");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
