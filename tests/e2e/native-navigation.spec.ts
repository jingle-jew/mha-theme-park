import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const item=(page:Page,id:string)=>page.locator(`[data-mha-page="${id}"]`);
const back=(page:Page)=>page.getByRole("button",{name:"Retour à MHA Theme Park",exact:true});
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const title=(page:Page,name:string)=>editor(page).getByRole("heading",{name,exact:true,level:1});
test.beforeEach(async({page})=>{
  const tokens=await login();
  await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
});
test("native categorized home, history and direct routes",async({page})=>{
  await page.goto("/mha-theme-park");
  await expect(title(page,"MHA Theme Park")).toBeVisible();
  await expect(editor(page).locator("ha-list-nav")).toHaveCount(4);
  await expect(editor(page).locator("ha-list-item-button")).toHaveCount(15);
  await expect(item(page,"charts")).toBeVisible();
  await item(page,"charts").click();
  await expect(page).toHaveURL(/\/mha-theme-park\/charts$/);
  await expect(title(page,"Graphiques")).toBeVisible();
  await page.goBack();
  await expect(title(page,"MHA Theme Park")).toBeVisible();
  await page.goForward();
  await expect(title(page,"Graphiques")).toBeVisible();
  await page.reload();
  await expect(title(page,"Graphiques")).toBeVisible();
  await back(page).click();
  await expect(title(page,"MHA Theme Park")).toBeVisible();
  await item(page,"portee").click();
  await expect(page).toHaveURL(/\/mha-theme-park\/scope$/);
  await expect(title(page,"Portée")).toBeVisible();
  await page.goto("/mha-theme-park/gauges");
  await expect(title(page,"Jauges")).toBeVisible();
  await page.goto("/mha-theme-park/unknown");
  await expect(title(page,"MHA Theme Park")).toBeVisible();
});
test("module draft survives native navigation without saving",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/palette");
    const input=page.getByLabel("Couleur primaire",{exact:true});
    await expect(input).toBeVisible();
    const original=await input.inputValue();
    const value=original==="#44aabb"?"#884422":"#44aabb";
    await input.fill(value);
    await expect(page.getByText("Modifications non enregistrées")).toBeVisible();
    await back(page).click();
    await expect.poll(()=>item(page,"palette").evaluate((el:any)=>el.supportingText)).toContain("Brouillon");
    await item(page,"charts").click();
    await page.goBack();
    await item(page,"palette").click();
    await expect(input).toHaveValue(value);
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
    await page.getByRole("button",{name:"Annuler",exact:true}).click();
    await expect(input).toHaveValue(original);
  } finally {ws.close();}
});
test("mobile navigation and recovery query are retained",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/mha-theme-park?mha_safe=1");
  await expect(item(page,"cards")).toBeVisible();
  await expect.poll(()=>editor(page).evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
  await item(page,"cards").click();
  await expect(page).toHaveURL(/\/cards\?mha_safe=1$/);
  await expect(title(page,"Cartes")).toBeVisible();
  await back(page).click();
  await expect(page).toHaveURL(/\/mha-theme-park\?mha_safe=1$/);
  await expect(item(page,"cards")).toBeVisible();
});
