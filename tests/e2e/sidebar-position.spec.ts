import {expect,test,type Page,type Locator} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

async function preferences(page:Page,values:Record<string,string|number|boolean>){
  await page.evaluate(async({values,asset})=>{
    const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset),r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,apply:"frontend"}]))}]};
    r.loaded=true;r.refresh();r.changed();
  },{values,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
}
async function geometry(locator:Locator){return locator.evaluate(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,direction:s.direction,radius:s.borderRadius,blur:s.backdropFilter,bg:s.backgroundColor};});}

test("sidebar and notification drawer follow the selected physical side and restore native layout",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.setViewportSize({width:1280,height:840});
  await page.goto("/lab-main/main");
  const sidebar=page.locator("home-assistant-main ha-sidebar");
  const shell=page.locator("home-assistant-main > ha-drawer .sidebar-shell");
  const header=page.locator("hui-root .header");
  const panel=page.locator("home-assistant-main partial-panel-resolver");
  const notification=page.locator("notification-drawer wa-drawer [part=dialog]");
  const close=page.locator("notification-drawer ha-icon-button-prev");
  await expect(sidebar).toBeVisible();
  await expect(header).toBeVisible();
  const open=async()=>{await sidebar.locator("ha-list-item-button.notifications").click();await expect(notification).toBeVisible();};
  for(const side of ["right","left"]){
    for(const floating of [false,true]){
      await preferences(page,{"sidebar.position":side,"sidebar.floating":floating,"sidebar.notificationsFloating":floating,"sidebar.radius":"24px","sidebar.floatingBorderWidth":"2px","sidebar.floatingBorder":"#112233","sidebar.color":"#123456","sidebar.opacity":70,"sidebar.blur":"8px"});
      await expect.poll(async()=>{
        const [s,h,p]=await Promise.all([geometry(shell),geometry(header),geometry(panel)]);
        console.log("layout",side,floating,s.left,s.right,h.left,h.right,p.left,p.right);
        return side==="right"?s.right>=1279&&Math.abs(h.right-s.left)<3&&p.left<2&&Math.abs(p.right-s.left)<3:s.left<2&&Math.abs(h.left-s.right)<3&&p.right>1278;
      }).toBe(true);
      await expect(sidebar).toHaveCSS("direction","ltr");
      if(floating)await expect(sidebar).toHaveCSS("border-radius","24px");
      await open();
      await expect.poll(async()=>{const r=await geometry(notification);return side==="right"?Math.abs(r.right-(floating?1272:1280))<2:Math.abs(r.left-(floating?8:0))<2;}).toBe(true);
      await expect(notification).toHaveCSS("direction","ltr");
      if(floating){
        await expect(notification).toHaveCSS("border-radius","24px");
        await expect(notification).toHaveCSS("backdrop-filter","blur(8px)");
        await expect(notification).toHaveCSS("border-top-width","2px");
        await expect.poll(async()=>Math.round((await geometry(notification)).top)).toBe(8);
        await expect.poll(async()=>Math.round((await geometry(notification)).bottom)).toBe(832);
        await expect(page.locator("notification-drawer .notifications")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
      }
      await close.click();await expect(notification).toHaveCount(0);
    }
  }
  await preferences(page,{"sidebar.position":"right","sidebar.floating":true,"sidebar.notificationsFloating":true,"sidebar.radius":"24px","frame.enabled":true,"frame.margin":"14px"});
  await expect.poll(async()=>{const [s,h,p]=await Promise.all([geometry(shell),geometry(header),geometry(panel)]);return Math.abs(s.right-1266)<2&&Math.abs(h.right-s.left)<3&&Math.abs(p.left-14)<2;}).toBe(true);
  await sidebar.locator("#sidebar-panel-lab-alt").click();
  await expect(page).toHaveURL(/lab-alt/);
  await page.goto("/logbook");
  await expect.poll(async()=>{const s=await geometry(shell),p=await geometry(panel);return s.right>1260&&p.right<=s.left+2;}).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await preferences(page,{"sidebar.position":"right","sidebar.floating":true,"sidebar.notificationsFloating":true,"sidebar.radius":"24px"});
  const mainDrawer=page.locator("home-assistant-main > ha-drawer");
  await expect(mainDrawer).toHaveAttribute("type","modal");
  await page.locator("ha-panel-logbook ha-menu-button").first().click();
  const sidebarDialog=mainDrawer.locator("wa-drawer [part=dialog]");
  await expect(sidebarDialog).toBeVisible();
  await expect.poll(async()=>Math.round((await geometry(sidebarDialog)).right)).toBe(382);
  await open();
  await expect.poll(async()=>{const r=await geometry(notification);return r.left>=7&&r.right<=383&&r.top>=7&&r.bottom<=837;}).toBe(true);
  await close.click();await expect(notification).toHaveCount(0);
  await page.setViewportSize({width:1280,height:840});
  await page.goto("/lab-main/main");
  await preferences(page,{});
  await expect.poll(async()=>Math.round((await geometry(shell)).left)).toBe(0);
});

test("sidebar position and floating notifications can be stored independently",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const snapshot=await ws.call<any>({type:"mha_theme_park/get"});
  const prior=snapshot.documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:prior?.revision??0,entries:{"sidebar.position":{value:"right",apply:"frontend"},"sidebar.notificationsFloating":{value:true,apply:"frontend"}}});
    await page.goto("/mha-theme-park/sidebar");
    const editor=page.locator("mha-theme-park-editor");
    await expect(editor.locator('[data-setting="sidebar.position"]')).toContainText("Position de la barre latérale");
    const toggle=editor.locator('[data-setting="sidebar.notificationsFloating"] ha-switch');
    await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(true);
    await toggle.click();
    await editor.getByRole("button",{name:"Enregistrer",exact:true}).click();
    await expect.poll(async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="").entries["sidebar.notificationsFloating"]?.value).toBe(false);
  }finally{
    const current=(await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
    if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:prior?.entries??{}});
    ws.close();
  }
});
