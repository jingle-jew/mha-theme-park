import {localLab} from "./local-preferences";
import {chooseColor,expectSwatch} from "./visual-controls";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const item=(page:Page,id:string)=>page.locator(`[data-mha-page="${id}"]`);
const back=(page:Page)=>page.getByRole("button",{name:"Retour à Theme Park",exact:true});
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const title=(page:Page,name:string)=>editor(page).getByRole("heading",{name,exact:true,level:1});
test.beforeEach(async({page})=>{
  const tokens=await login();
  await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
});
test("native categorized home, history and direct routes",async({page})=>{
  await page.goto("/mha-theme-park");
  await expect(title(page,"Theme Park")).toBeVisible();
  await expect(editor(page).locator("ha-list-nav")).toHaveCount(4);
  await expect(item(page,"portee")).toHaveCount(0);
  await expect(item(page,"transfer")).toBeVisible();
  await expect(item(page,"charts")).toBeVisible();
  await item(page,"charts").click();
  await expect(page).toHaveURL(/\/mha-theme-park\/charts$/);
  await expect(title(page,"Graphiques")).toBeVisible();
  await page.goBack();
  await expect(title(page,"Theme Park")).toBeVisible();
  await page.goForward();
  await expect(title(page,"Graphiques")).toBeVisible();
  await page.reload();
  await expect(title(page,"Graphiques")).toBeVisible();
  await back(page).click();
  await expect(title(page,"Theme Park")).toBeVisible();
  await page.goto("/mha-theme-park/scope");
  await expect(title(page,"Theme Park")).toBeVisible();
  await page.goto("/mha-theme-park/gauges");
  await expect(title(page,"Jauges")).toBeVisible();
  await page.goto("/mha-theme-park/unknown");
  await expect(title(page,"Theme Park")).toBeVisible();
});
test("autosaved module changes survive navigation without touching server preferences",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const before=await ws.call({type:"mha_theme_park/get"});
  const {read}=await localLab(page,auth,ws);
  try{
    await page.goto("/mha-theme-park/palette");
    await editor(page).locator("#module-suspension").click();
    await chooseColor(page,"palette.primary","#44aabb");
    await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#44aabb");
    await back(page).click();
    await item(page,"charts").click();
    await page.goBack();
    await item(page,"palette").click();
    await expectSwatch(page,"palette.primary","#44aabb");
    await page.reload();
    await expectSwatch(page,"palette.primary","#44aabb");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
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
