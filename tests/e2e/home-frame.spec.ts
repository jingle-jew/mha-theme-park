import {expect,test,type Page} from "@playwright/test";
import {login} from "../lab/provision.mjs";
async function prefs(page:Page,values:Record<string,string|boolean|number>){
  await page.evaluate(async({values,asset})=>{
    const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset),r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,apply:"frontend"}]))}]};
    r.loaded=true;r.refresh();r.changed();
  },{values,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
}
test.beforeEach(async({page})=>await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login()));
test("MHA home uses circular native MDI glyph backgrounds",async({page})=>{
  await page.goto("/mha-theme-park");
  const editor=page.locator("mha-theme-park-editor"),rows=editor.locator("ha-list-item-button[data-mha-page]");
  await expect(rows.first()).toBeVisible();
  await prefs(page,{"palette.accent":"#785192"});
  const icons=rows.locator(".module-icon");
  expect(await icons.count()).toBe(await rows.count());
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    await expect.poll(()=>icons.evaluateAll(els=>els.every(e=>{
      const b=e.getBoundingClientRect(),s=getComputedStyle(e),g=e.querySelector("ha-icon") as HTMLElement&{icon:string};
      const r=g.getBoundingClientRect();
      return Math.abs(b.width-40)<1&&Math.abs(b.height-40)<1&&
        ["50%","9999px","100%","999px"].includes(s.borderRadius)&&
        s.backgroundColor!=="rgba(0, 0, 0, 0)"&&g.icon.startsWith("mdi:")&&Math.abs(r.width-24)<1;
    }))).toBe(true);
  }
  await rows.filter({hasText:"Palette"}).click();await expect(page).toHaveURL(/palette$/);
});
test("frame and sidebar corners remain concentric on both sides and honor explicit radius",async({page})=>{
  await page.setViewportSize({width:1440,height:900});await page.goto("/lab-main/main");
  const main=page.locator("home-assistant-main"),sidebar=page.locator("home-assistant-main ha-sidebar");
  await expect(sidebar).toBeVisible();
  const radius=()=>main.evaluate(e=>getComputedStyle(e,"::after").borderTopLeftRadius);
  const gap=async(side:string)=>main.evaluate((e,side)=>{
    const s=e.shadowRoot!.querySelector("ha-sidebar")!.getBoundingClientRect(),frame=getComputedStyle(e,"::after");
    return {top:Math.round(s.top-parseFloat(frame.top)),edge:Math.round(side==="left"?s.left-parseFloat(frame.left):innerWidth-parseFloat(frame.right)-s.right)};
  },side);
  for(const side of ["left","right"]){
    for(const r of [20,30,44]){
      await prefs(page,{"frame.enabled":true,"frame.margin":"14px","sidebar.floating":true,"sidebar.position":side,"shape.cards":r+"px","sidebar.radius":r+"px"});
      await expect.poll(radius).toBe(r+8+"px");
      await expect(sidebar).toHaveCSS("border-radius",r+"px");
      await expect.poll(()=>gap(side)).toEqual({top:8,edge:8});
    }
    await prefs(page,{"frame.enabled":true,"frame.margin":"14px","sidebar.floating":true,"sidebar.position":side,"shape.cards":"30px"});
    await expect(sidebar).toHaveCSS("border-radius","30px");
    await expect.poll(radius).toBe("38px");
    await prefs(page,{"frame.enabled":true,"frame.radius":"18px","sidebar.floating":true,"sidebar.position":side,"sidebar.radius":"30px"});
    await expect.poll(radius).toBe("18px");
    await expect(sidebar).toHaveCSS("border-radius","30px");
  }
  await prefs(page,{});
  await expect.poll(()=>main.evaluate(e=>getComputedStyle(e,"::after").content)).toBe("none");
});
