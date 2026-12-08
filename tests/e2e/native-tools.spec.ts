import {swatch,chooseColor,expectSwatch,setVisualSlider,visualSlider} from "./visual-controls";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const button=(page:Page,name:string)=>editor(page).getByRole("button",{name,exact:true});
const input=(page:Page,id:string)=>editor(page).locator(`ha-input[id="${id}"] input`);
const modal=(page:Page)=>editor(page).locator("ha-dialog");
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
test("native scope and diagnostics confirmations do not change settings when canceled",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/scope");
    await expect(editor(page).locator("#scope-owner")).toBeVisible();
    await choose(page,"scope-owner","device");
    await expect.poll(()=>editor(page).locator("#scope-dashboard").evaluate((e:any)=>e.disabled)).toBe(true);
    await choose(page,"scope-owner","personal");
    await choose(page,"scope-dashboard","lab-main");
    await expect.poll(()=>editor(page).locator("#scope-application").evaluate((e:any)=>e.disabled)).toBe(true);
    await choose(page,"scope-dashboard","__all__");
    await button(page,"Réinitialiser tous les profils de ce propriétaire").click();
    await expect(modal(page).getByText("Cette action est immédiate.",{exact:false})).toBeVisible();
    await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
    await expect.poll(()=>modal(page).evaluate((e:any)=>e.open)).toBe(false);
    await page.goto("/mha-theme-park/diagnostics");
    await expect(editor(page).getByRole("heading",{name:"Compatibilité des composants"})).toBeVisible();
    await button(page,"Suspendre dans cet onglet").click();
    await expect(button(page,"Réactiver dans cet onglet")).toBeVisible();
    await button(page,"Réactiver dans cet onglet").click();
    await button(page,"Suspendre pour tous").click();
    await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("native transfer validates pasted and local JSON and prepares only drafts",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/transfer");
    const text=editor(page).locator("#preset-json textarea");
    await text.fill("not json");
    await button(page,"Valider le preset").click();
    await expect(editor(page).locator("ha-alert").filter({hasText:/JSON|invalide/i})).toBeVisible();
    const preset={format:"mha-theme-park-preset",schemaVersion:1,name:"Lab import",modules:{palette:{preferences:{"palette.primary":{value:"#345678",apply:"frontend"}}}}};
    await editor(page).locator("#preset-file").setInputFiles({name:"preset.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(preset))});
    await expect(editor(page).getByRole("heading",{name:"Lab import"})).toBeVisible();
    await expect(button(page,"Préparer les brouillons")).toBeEnabled();
    await button(page,"Préparer les brouillons").click();
    await expect(editor(page).getByText("Import préparé dans les brouillons.",{exact:false})).toBeVisible();
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
    await editor(page).getByRole("button",{name:"Retour à MHA Theme Park"}).click();
    await editor(page).locator('[data-mha-page="palette"]').click();
    await expectSwatch(page,"palette.primary","#345678");
    await button(page,"Annuler").click();
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("native CSS variable editor rejects unsafe values and retains drafts",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/advanced");
    await input(page,"new-variable").fill("--lab-native-test");
    await button(page,"Ajouter").click();
    const variable=input(page,"css---lab-native-test");
    await variable.fill("url(http://example.com)");
    await variable.press("Tab");
    await expect(editor(page).getByText("Valeur CSS refusée.")).toBeVisible();
    await expect(button(page,"Enregistrer")).toBeDisabled();
    await variable.fill("calc(2px + 3px)");
    await variable.press("Tab");
    await expect(button(page,"Enregistrer")).toBeEnabled();
    await button(page,"Annuler").click();
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("advanced native color dialog preserves alpha and applies only on confirmation",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/palette");
    const original=await swatch(page,"palette.primary").locator("span").evaluate(e=>getComputedStyle(e).backgroundColor);
    await swatch(page,"palette.primary").click();
    await expect(modal(page).locator("mha-color-sliders")).toBeVisible();
    await expect(modal(page).locator('input[type="color"],#advanced-color-hex,#advanced-color-rgb')).toHaveCount(0);
    await setVisualSlider(visualSlider(page,"advanced-color-alpha"),50);
    await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
    await expect(swatch(page,"palette.primary").locator("span")).toHaveCSS("background-color",original);
    await chooseColor(page,"palette.primary","#44668880");
    await expectSwatch(page,"palette.primary","#44668880");
    await button(page,"Annuler").click();
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});

test("native JSON and YAML download buttons export saved sparse overrides only",async({page})=>{
  const {readFile}=await import("node:fs/promises");
  const ws=await connect(await login());
  const key={owner:"personal",dashboard:""};
  const find=(snapshot:any)=>snapshot.documents.find((doc:any)=>doc.owner===key.owner&&doc.dashboard===key.dashboard);
  const old=find(await ws.call({type:"mha_theme_park/get"}));
  const entries={"palette.primary":{value:"#123456",apply:"frontend"},"cards.opacity":{value:0,apply:"dashboards"}};
  try {
    const saved=await ws.call({type:"mha_theme_park/put",...key,revision:old?.revision??0,entries});
    await page.goto("/mha-theme-park/transfer");
    await input(page,"export-name").fill("Lab export");
    const jsonPromise=page.waitForEvent("download");
    await button(page,"Exporter le preset JSON").click();
    const json=await jsonPromise;
    expect(json.suggestedFilename()).toMatch(/\.json$/);
    const preset=JSON.parse(await readFile((await json.path())!,"utf8"));
    expect(preset.name).toBe("Lab export");
    expect(preset.modules.palette.preferences).toEqual({"palette.primary":entries["palette.primary"]});
    expect(preset.modules.cards.preferences).toEqual({"cards.opacity":entries["cards.opacity"]});
    expect(Object.keys(preset.modules).sort()).toEqual(["cards","palette"]);
    const yamlPromise=page.waitForEvent("download");
    await button(page,"Exporter YAML").click();
    const yaml=await yamlPromise;
    expect(yaml.suggestedFilename()).toMatch(/\.yaml$/);
    expect(await readFile((await yaml.path())!,"utf8")).toContain("#123456");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(saved);
  } finally {
    const now=find(await ws.call({type:"mha_theme_park/get"}));
    await ws.call({type:"mha_theme_park/put",...key,revision:now?.revision??0,entries:old?.entries??{}});
    ws.close();
  }
});
