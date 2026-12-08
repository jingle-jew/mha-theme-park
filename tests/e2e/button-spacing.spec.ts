import { expect,test,type Locator } from "@playwright/test";
import { login } from "../lab/provision.mjs";

async function gap(group:Locator,selector:string){
  return group.evaluate((e,selector)=>{
    const rects=[...e.querySelectorAll(selector)].filter(n=>n.parentElement===e).map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height).sort((a,b)=>a.left-b.left);
    return rects.length>=2?Math.round(rects[1]!.left-rects[0]!.right):-999;
  },selector);
}
test("ordinary action rows receive reversible spacing without separating segmented buttons",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  async function prefs(style:string,enabled=true){
    await page.evaluate(async({style,enabled,asset})=>{
      const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset),r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
      r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:enabled?{"buttons.button":{value:style,apply:"frontend"}}:{}}]};
      r.loaded=true;r.refresh();r.changed();
    },{style,enabled,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
  }
  await page.setViewportSize({width:1440,height:840});
  for(const {path,group,selector,space} of [
    {path:"/lab-main/main",group:"hui-root .action-items",selector:"ha-icon-button",space:4},
    {path:"/profile",group:"ha-profile-dashboard .actions",selector:"ha-button",space:8}
  ]){
    await page.goto(path);
    const row=page.locator(group);
    await expect(row).toBeVisible();
    await prefs("native",false);
    await expect.poll(()=>gap(row,selector)).toBe(0);
    for(const style of ["soft","outline","filled"]){
      await prefs(style);
      await expect.poll(()=>gap(row,selector)).toBe(space);
      await expect(row).toHaveCSS("column-gap",space+"px");
    }
    // Existing spacing must take priority, not get a second margin.
    await row.evaluate(e=>(e as HTMLElement).style.columnGap="12px");
    await expect.poll(()=>gap(row,selector)).toBe(12);
    await row.evaluate(e=>(e as HTMLElement).style.removeProperty("column-gap"));
    await prefs("native",false);
    await expect.poll(()=>gap(row,selector)).toBe(0);
  }
  await page.goto("/calendar");
  const segmented=page.locator("ha-button-toggle-group wa-button-group").first();
  await expect(segmented).toBeVisible();
  await prefs("native",false);
  const nativeGap=await gap(segmented,"ha-button");
  await prefs("soft");
  await expect.poll(()=>gap(segmented,"ha-button")).toBe(nativeGap);
});
