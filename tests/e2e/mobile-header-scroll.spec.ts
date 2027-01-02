import {writeValues} from "./local-preferences";
import {expect,test,type Page} from "@playwright/test";
import {login} from "../lab/provision.mjs";

const overflow=(page:Page)=>page.evaluate(()=>document.documentElement.scrollHeight-document.documentElement.clientHeight);
const rootScroll=(page:Page)=>page.evaluate(()=>window.scrollY);
const insets=async(page:Page,top:number,bottom:number)=>page.evaluate(({top,bottom})=>{
  document.documentElement.style.setProperty("--app-safe-area-inset-top",top+"px");
  document.documentElement.style.setProperty("--app-safe-area-inset-bottom",bottom+"px");
},{top,bottom});
async function prefs(page:Page,values:Record<string,string|number|boolean>){
  await writeValues(page,values);
}
test.use({viewport:{width:390,height:840},isMobile:({browserName},use)=>use(browserName!=="firefox"),hasTouch:true,userAgent:"Mozilla/5.0 (Linux; Android 17; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36"});
test("mobile MHA reserves safe areas exactly once and only scrolls content",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  // Simulate the Companion App's initial insets before HA creates the panel.
  // HA replaces the root inline theme styles during startup, so inject a
  // temporary stylesheet rather than setting the inline variables too early.
  await page.addInitScript(()=>document.addEventListener("DOMContentLoaded",()=>{
    const style=document.createElement("style");
    style.id="test-initial-safe-area";
    style.textContent="html { --app-safe-area-inset-top:34px!important; --app-safe-area-inset-bottom:24px!important; }";
    document.head.append(style);
  }));
  for(const route of ["/mha-theme-park","/mha-theme-park/palette"]){
    await page.goto(route);
    const editor=page.locator("mha-theme-park-editor"),bar=editor.locator(".top-app-bar"),row=bar.locator(".row"),content=editor.locator(".top-app-bar-fixed-adjust");
    await expect(content).toBeVisible();
    const registration=await page.evaluate(()=>(document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom);
    expect(registration.handle_safe_area).toBe(true);
    expect(registration.module_url).toMatch(/-[a-f0-9]{16}\/mha-theme-park\.js$/);
    await expect(page.locator("ha-panel-custom").filter({has:page.locator("mha-theme-park-panel")})).toHaveCSS("padding-top","0px");
    await expect.poll(()=>overflow(page)).toBe(0);
    await expect.poll(()=>row.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(34);
    await page.evaluate(()=>document.getElementById("test-initial-safe-area")?.remove());
    await prefs(page,{"frame.enabled":true,"frame.margin":"14px","sidebar.floating":true,"module.palette.suspended":false});
    for(const [top,bottom] of [[0,0],[34,0],[34,24],[48,34]]){
      await insets(page,top!,bottom!);
      await expect.poll(()=>overflow(page)).toBe(0);
      await expect.poll(()=>bar.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(0);
      await expect.poll(()=>row.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(top);
      await expect.poll(()=>content.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(top!+56);
      await expect.poll(()=>content.evaluate(e=>Math.round(e.getBoundingClientRect().bottom))).toBe(840);
      await expect.poll(()=>content.evaluate(e=>e.scrollHeight-e.clientHeight)).toBeGreaterThan(50);
      await content.evaluate(e=>e.scrollTop=e.scrollHeight);
      await expect.poll(()=>content.evaluate(e=>e.scrollTop)).toBeGreaterThan(50);
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      await expect.poll(()=>rootScroll(page)).toBe(0);
      await expect.poll(()=>row.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(top);
      await content.evaluate(e=>e.scrollTop=0);
      await expect.poll(()=>content.evaluate(e=>e.scrollTop)).toBe(0);
      await expect.poll(()=>row.evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(top);
    }
  }
  await page.setViewportSize({width:390,height:740});
  await expect.poll(()=>overflow(page)).toBe(0);
  await expect.poll(()=>page.locator("mha-theme-park-editor .top-app-bar-fixed-adjust").evaluate(e=>Math.round(e.getBoundingClientRect().bottom))).toBe(740);
  // Native page navigation must not retain a MHA-specific safe-area override.
  await page.goto("/config/dashboard");
  const native=page.locator("ha-top-app-bar-fixed .top-app-bar").first();
  await expect(native).toBeVisible();
  await page.evaluate(()=>document.getElementById("test-initial-safe-area")?.remove());
  await insets(page,34,24);
  await expect(native).toHaveCSS("padding-top","34px");
  await expect(page.locator("mha-theme-park-panel")).toHaveCount(0);
});

test("translucent native tabbed pages keep their content directly below the mobile toolbar",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  for(const path of ["/config/integrations","/config/automation/dashboard","/config/areas","/config/lovelace/dashboards","/marketplace/installed"]){
    await page.goto(path);
    const subpage=page.locator("hass-tabs-subpage:visible").first();
    const toolbar=subpage.locator(".toolbar").first();
    await expect(toolbar).toBeVisible();
    await insets(page,34,24);
    await prefs(page,{});
    const probeId=await toolbar.evaluate(bar=>{
      const root=bar.getRootNode() as ShadowRoot;
      const content=root.querySelector(".container > .content")!;
      const probe=document.createElement("div");
      probe.id="test-native-content-start";
      content.prepend(probe);
      return probe.id;
    });
    const gap=()=>toolbar.evaluate((bar,id)=>{
      const root=bar.getRootNode() as ShadowRoot;
      return Math.round(root.getElementById(id)!.getBoundingClientRect().top-bar.getBoundingClientRect().bottom);
    },probeId);
    await expect.poll(gap,{message:path}).toBe(0);
    await prefs(page,{"header.opacity":60,"header.blur":"16px"});
    await expect(toolbar).toHaveCSS("backdrop-filter","blur(16px)");
    await expect.poll(gap,{message:path}).toBe(0);
  }
});

test("late header registration preserves the mobile safe area and color",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/mha-theme-park");
  const editor=page.locator("mha-theme-park-editor");
  const native=editor.locator("ha-top-app-bar-fixed .top-app-bar");
  await expect(native).toBeVisible();
  await prefs(page,{"module.header.suspended":false,"header.sameAsPage":false,"header.color":"#112233","header.opacity":100});
  await insets(page,34,24);
  await editor.evaluate(async el=>{
    const registry=customElements;
    const get=registry.get.bind(registry),whenDefined=registry.whenDefined.bind(registry);
    const name="ha-top-app-bar-fixed";
    let release!:(ctor:CustomElementConstructor)=>void;
    const waiting=new Promise<CustomElementConstructor>(resolve=>release=resolve);
    registry.get=key=>key===name?undefined:get(key);
    registry.whenDefined=key=>key===name?waiting:whenDefined(key);
    const parent=el.parentNode!;
    el.remove();
    parent.appendChild(el);
    (el as any).requestUpdate();
    await (el as any).updateComplete;
    (window as any).releaseHeader=()=>{
      Object.assign(registry,{get,whenDefined});
      release(get(name)!);
    };
  });
  const fallback=editor.locator(".native-fallback-header");
  for(const bar of [fallback,native]){
    if(bar===native) await page.evaluate(()=>(window as any).releaseHeader());
    await expect(bar).toBeVisible();
    await expect(bar).toHaveCSS("padding-top","34px");
    await expect(bar).toHaveCSS("height","90px");
    await expect(bar).toHaveCSS("background-color","rgb(17, 34, 51)");
    await expect.poll(()=>editor.locator("main").evaluate(e=>Math.round(e.getBoundingClientRect().top))).toBe(90);
  }
});
