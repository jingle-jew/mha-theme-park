import { gaugesAvailable } from "../../frontend/src/modules/availability";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
const editor=(page:Page)=>page.locator("mha-theme-park-editor");
const theme=(page:Page,name:string,dark:boolean)=>page.locator("home-assistant").evaluate((el,detail)=>el.dispatchEvent(new CustomEvent("settheme",{detail,bubbles:true,composed:true})),{theme:name,dark});
const shell=(page:Page)=>editor(page).locator(".shell");
test.beforeEach(async({page})=>{
  const tokens=await login();
  await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
});
test("native editor inherits live HA colors and card styling without storing overrides",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const before=await ws.call({type:"mha_theme_park/get"});
    await page.goto("/mha-theme-park/cards?mha_safe=1");
    await editor(page).locator("#module-suspension").click();
    const card=editor(page).locator(".module-section ha-card").first();
    await expect(card).toBeVisible();
    await theme(page,"Lab modes",false);
    await expect(shell(page)).toHaveCSS("background-color","rgb(237, 247, 244)");
    await expect(shell(page)).toHaveCSS("color","rgb(18, 43, 37)");
    await theme(page,"Lab modes",true);
    await expect(shell(page)).toHaveCSS("background-color","rgb(21, 30, 38)");
    await expect(shell(page)).toHaveCSS("color","rgb(233, 238, 244)");
    await theme(page,"Lab appearance",false);
    await expect(card).toHaveCSS("border-radius","22px");
    await expect(card).toHaveCSS("border-top-width","3px");
    await expect(card).toHaveCSS("border-top-color","rgb(171, 205, 239)");
    await expect(card).toHaveCSS("background-color","rgba(30, 60, 90, 0.5)");
    await expect(card).toHaveCSS("box-shadow",/4px 12px/);
    await theme(page,"default",false);
    await expect(card).not.toHaveCSS("border-radius","22px");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{ws.close();}
});
test("editor typography follows HA tokens rather than a hardcoded font",async({page})=>{
  await page.goto("/mha-theme-park/palette?mha_safe=1");
  await editor(page).locator("#module-suspension").click();
  await expect(editor(page).locator(".module-section ha-card").first()).toBeVisible();
  // A browser-local token change simulates theme typography, without altering HA configuration.
  await editor(page).evaluate(el=>{
    el.style.setProperty("--ha-font-family-body","monospace");
    el.style.setProperty("--ha-font-size-m","19px");
    el.style.setProperty("--ha-font-size-xl","26px");
    el.style.setProperty("--error-color","rgb(200, 30, 45)");
  });
  await expect(editor(page)).toHaveCSS("font-family","monospace");
  await expect(editor(page)).toHaveCSS("font-size","19px");
  await expect(editor(page).locator("#palette-title")).toHaveCSS("font-size","26px");
});
test("native compositions remain within a mobile viewport",async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:390,height:844});
  for(const path of ["","/palette","/shapes","/cards","/charts",...(gaugesAvailable?["/gauges"]:[]),"/scope","/transfer","/diagnostics"]){
    await page.goto("/mha-theme-park"+path+"?mha_safe=1");
    await expect(editor(page).locator("main")).toBeVisible();
    await expect.poll(()=>editor(page).locator("main").evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
  }
  await page.goto("/mha-theme-park/palette");
  await editor(page).locator("#module-suspension").click();
  await editor(page).getByRole("button",{name:"Couleur primaire",exact:true}).click();
  await expect(editor(page).locator("mha-color-sliders")).toBeVisible();
  await editor(page).locator("ha-dialog").getByRole("button",{name:"Annuler",exact:true}).click();
});
