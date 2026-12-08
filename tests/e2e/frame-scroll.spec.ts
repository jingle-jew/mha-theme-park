import {expect,test,type Page} from "@playwright/test";
import {login} from "../lab/provision.mjs";
async function prefs(page:Page,values:Record<string,string|number|boolean>){
  await page.evaluate(async({values,asset})=>{
    const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset),r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,apply:"frontend"}]))}]};
    r.loaded=true;r.refresh();r.changed();
  },{values,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
}
const overflow=(page:Page)=>page.evaluate(()=>document.documentElement.scrollHeight-document.documentElement.clientHeight);
test.beforeEach(async({page})=>await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login()));
test("framed short home has no phantom document scroll and native header remains unscrolled",async({page})=>{
  await page.setViewportSize({width:1440,height:1100});
  await page.goto("/home/overview");
  const view=page.locator("hui-view-container"),main=page.locator("home-assistant-main"),drawer=main.locator("ha-drawer").first(),header=page.locator("hui-root .header");
  await expect(view).toBeVisible();
  for(const floating of [true,false]){
    for(const margin of [8,14,24]){
      await prefs(page,{"frame.enabled":true,"frame.margin":margin+"px","sidebar.floating":floating});
      await expect.poll(()=>overflow(page)).toBe(0);
      await expect.poll(()=>drawer.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(margin);
      await expect.poll(()=>drawer.evaluate(e=>Math.round(e.getBoundingClientRect().bottom))).toBe(1100-margin);
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
      await expect(page.locator("hui-root")).not.toHaveAttribute("scrolled","");
      await expect.poll(()=>header.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(margin);
    }
  }
  await prefs(page,{});
  await expect.poll(()=>overflow(page)).toBe(0);
  await expect.poll(()=>drawer.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(0);
});
test("native settings scroll only within their content and long Lovelace views remain scrollable",async({page})=>{
  await page.setViewportSize({width:1280,height:720});
  const values={"frame.enabled":true,"frame.margin":"14px","sidebar.floating":true};
  await page.goto("/config/dashboard");
  const bar=page.locator("ha-top-app-bar-fixed .top-app-bar").first(),content=page.locator("ha-top-app-bar-fixed .top-app-bar-fixed-adjust").first();
  await expect(content).toBeVisible();
  await prefs(page,values);
  await expect.poll(()=>overflow(page)).toBe(0);
  const top=await bar.evaluate(e=>e.getBoundingClientRect().top);
  await expect.poll(()=>content.evaluate(e=>e.scrollHeight-e.clientHeight)).toBeGreaterThan(100);
  await content.evaluate(e=>e.scrollTop=e.scrollHeight);
  await expect.poll(()=>content.evaluate(e=>e.scrollTop)).toBeGreaterThan(100);
  await expect.poll(()=>bar.evaluate(e=>e.getBoundingClientRect().top)).toBe(top);
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
  await content.evaluate(e=>e.scrollTop=0);
  await expect.poll(()=>content.evaluate(e=>e.scrollTop)).toBe(0);
  await page.goto("/lab-main/main");
  const view=page.locator("hui-view-container"),header=page.locator("hui-root .header");
  await expect(view).toBeVisible();
  await prefs(page,values);
  await expect.poll(()=>overflow(page)).toBeGreaterThan(50);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(50);
  await expect.poll(()=>header.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(14);
  await expect.poll(()=>view.evaluate(e=>Math.round(e.getBoundingClientRect().bottom))).toBeLessThanOrEqual(721);
  await page.evaluate(()=>window.scrollTo(0,0));
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
  await expect(page.locator("hui-root")).not.toHaveAttribute("scrolled","");
});
