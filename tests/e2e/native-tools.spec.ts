import {swatch,chooseColor,expectSwatch,setVisualSlider,visualSlider} from "./visual-controls";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {localLab} from "./local-preferences";
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const button=(page:Page,name:string)=>editor(page).getByRole("button",{name,exact:true});
const input=(page:Page,id:string)=>editor(page).locator(`ha-input[id="${id}"] input`);
const modal=(page:Page)=>editor(page).locator("ha-dialog");
test("diagnostic confirmations do not alter local preferences when canceled",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const {read,write}=await localLab(page,auth,ws);
 try{
  await write({"palette.primary":{value:"#123456",apply:"frontend"}});
  const before=await read();
  await page.goto("/mha-theme-park/scope");
  await expect(editor(page).locator("#scope-owner")).toHaveCount(0);
  await page.goto("/mha-theme-park/diagnostics");
  for(const name of ["Réinitialiser cet appareil","Suspendre sur cet appareil"]){
   await button(page,name).click();
   await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
   expect(await read()).toEqual(before);
  }
  await button(page,"Suspendre dans cet onglet").click();
  await expect(button(page,"Réactiver dans cet onglet")).toBeVisible();
  await button(page,"Réactiver dans cet onglet").click();
  expect(await read()).toEqual(before);
 }finally{ws.close();}
});
test("native transfer validates JSON and persists only after confirmation",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const server=await ws.call({type:"mha_theme_park/get"});
 const {read}=await localLab(page,auth,ws);
 try{
  const before=await read();
  await page.goto("/mha-theme-park/transfer");
  const text=editor(page).locator("#preset-json textarea");
  await text.fill("not json");
  await button(page,"Valider le préréglage").click();
  await expect(editor(page).locator("ha-alert").filter({hasText:"JSON invalide"})).toBeVisible();
  const preset={format:"mha-theme-park-preset",schemaVersion:1,name:"Lab import",modules:{palette:{preferences:{"palette.primary":{value:"#345678",apply:"frontend"}}}}};
  await editor(page).locator("#preset-file").setInputFiles({name:"preset.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(preset))});
  await expect(editor(page).getByRole("heading",{name:"Lab import"})).toBeVisible();
  await button(page,"Importer les réglages").click();
  await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
  expect(await read()).toEqual(before);
  await button(page,"Importer les réglages").click();
  await modal(page).getByRole("button",{name:"Confirmer",exact:true}).click();
  await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#345678");
  await page.goto("/mha-theme-park/palette");
  await expectSwatch(page,"palette.primary","#345678");
  expect(await ws.call({type:"mha_theme_park/get"})).toEqual(server);
 }finally{ws.close();}
});
test("native CSS variable editor rejects invalid values and autosaves valid ones",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const {read}=await localLab(page,auth,ws);
 try{
  await page.goto("/mha-theme-park/advanced");
  await editor(page).locator("#module-suspension").click();
  await input(page,"new-variable").fill("--lab-native-test");
  await button(page,"Ajouter").click();
  const variable=input(page,"css---lab-native-test");
  await variable.fill("url(http://example.com)");
  await variable.press("Tab");
  await expect(editor(page).getByText("Valeur CSS refusée.")).toBeVisible();
  expect((await read()).entries["advanced.css.--lab-native-test"]).toBeUndefined();
  await variable.fill("calc(2px + 3px)");
  await variable.press("Tab");
  await expect.poll(async()=> (await read()).entries["advanced.css.--lab-native-test"]?.value).toBe("calc(2px + 3px)");
 }finally{ws.close();}
});
test("advanced native color dialog preserves alpha and applies only on confirmation",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const {read}=await localLab(page,auth,ws);
 try{
  await page.goto("/mha-theme-park/palette");
  await editor(page).locator("#module-suspension").click();
  const original=await swatch(page,"palette.primary").locator("span").evaluate(e=>getComputedStyle(e).backgroundColor);
  await swatch(page,"palette.primary").click();
  await expect(modal(page).locator("mha-color-sliders")).toBeVisible();
  await setVisualSlider(visualSlider(page,"advanced-color-alpha"),50);
  await modal(page).getByRole("button",{name:"Annuler",exact:true}).click();
  await expect(swatch(page,"palette.primary").locator("span")).toHaveCSS("background-color",original);
  expect((await read()).entries["palette.primary"]).toBeUndefined();
  await chooseColor(page,"palette.primary","#44668880");
  await expectSwatch(page,"palette.primary","#44668880");
  await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#44668880");
 }finally{ws.close();}
});
test("native JSON and YAML download buttons export saved sparse overrides only",async({page})=>{
 const {readFile}=await import("node:fs/promises");
 const auth=await login(),ws=await connect(auth);
 const {read,write}=await localLab(page,auth,ws);
 const entries={"palette.primary":{value:"#123456",apply:"frontend" as const},"cards.opacity":{value:0,apply:"dashboards" as const}};
 try{
  await write(entries);
  const saved=await read();
  await page.goto("/mha-theme-park/transfer");
  await input(page,"export-name").fill("Lab export");
  const jsonPromise=page.waitForEvent("download");
  await button(page,"Exporter le préréglage JSON").click();
  const json=await jsonPromise;
  expect(json.suggestedFilename()).toMatch(/\.json$/);
  const preset=JSON.parse(await readFile((await json.path())!,"utf8"));
  expect(preset.name).toBe("Lab export");
  expect(preset.modules.palette.preferences["palette.primary"].value).toBe("#123456");
  expect(preset.modules.cards.preferences["cards.opacity"].value).toBe(0);
  expect(Object.keys(preset.modules).sort()).toEqual(["cards","palette"]);
  const yamlPromise=page.waitForEvent("download");
  await button(page,"Exporter YAML").click();
  const yaml=await yamlPromise;
  expect(yaml.suggestedFilename()).toMatch(/\.yaml$/);
  expect(await readFile((await yaml.path())!,"utf8")).toContain("#123456");
  expect(await read()).toEqual(saved);
 }finally{ws.close();}
});
