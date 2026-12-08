import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
async function prefs(page:Page,values:Record<string,string|boolean|number>){
  await page.evaluate(async({values,asset})=>{
    const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset),r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,apply:"frontend"}]))}]};
    r.loaded=true;r.refresh();r.changed();
  },{values,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
}
test("five shadows share surface colors, preserve text-only cards and restore native styles",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const config=await ws.call<any>({type:"lovelace/config",url_path:"lab-main"});
  const modified=structuredClone(config);
  modified.views[0].cards.unshift({type:"markdown",text_only:true,content:"## Text-only lab"},{type:"markdown",content:"## Normal markdown lab"});
  await ws.call({type:"lovelace/config/save",url_path:"lab-main",config:modified});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await page.setViewportSize({width:1440,height:900});await page.goto("/lab-main/main");
    const card=page.locator("hui-entities-card ha-card").first();
    const plain=page.locator("hui-markdown-card ha-card.text-only");
    const normal=page.locator("hui-markdown-card ha-card:not(.text-only)");
    const sidebar=page.locator("home-assistant-main ha-sidebar");
    const header=page.locator("hui-root .header");
    await expect(card).toBeVisible();await expect(plain).toBeVisible();await expect(normal).toBeVisible();
    await prefs(page,{});
    await expect(plain).toHaveCSS("box-shadow","none");
    const native=await card.evaluate(e=>getComputedStyle(e).boxShadow);
    const notification=page.locator("notification-drawer wa-drawer [part=dialog]");
    for(const dark of [false,true]){
      const color=dark?"#292a36":"#eae7f4";
      await page.emulateMedia({colorScheme:dark?"dark":"light"});
      for(const preset of ["none","soft","lifted","neumorphism-in","neumorphism-out"]){
        await prefs(page,{"cards.color":color,"cards.shadow":preset,"shape.cards":"24px","sidebar.color":color,"sidebar.floating":true,"sidebar.floatingShadow":preset,"sidebar.notificationsFloating":true,"header.color":color,"header.sameAsPage":false,"header.shadow":preset});
        const pattern=preset==="none"?/^none$/:preset==="soft"?/0px 3px 8px -3px/:preset==="lifted"?/0px 7px 18px -5px/:preset==="neumorphism-in"?/inset.*inset/:/4px 4px 9px -2px.*-4px -4px 9px -2px/;
        await expect(card).toHaveCSS("box-shadow",pattern);
        await expect(normal).toHaveCSS("box-shadow",pattern);
        await expect(plain).toHaveCSS("box-shadow","none");
        await expect(plain).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
        await expect(plain).toHaveCSS("border-top-width","0px");
        await expect(card).toHaveCSS("border-radius","24px");
        await expect(sidebar).toHaveCSS("box-shadow",pattern);
        if(preset.startsWith("neumorphism")){
          // Header extension puts the actual shadow on its ::before band.
          const headerShadow=()=>header.evaluate(e=>[getComputedStyle(e).boxShadow,getComputedStyle(e,"::before").boxShadow,getComputedStyle(e,"::after").boxShadow].join(" "));
          await expect.poll(headerShadow).toMatch(pattern);
          await sidebar.locator("ha-list-item-button.notifications").click();
          await expect(notification).toBeVisible();
          await expect(notification).toHaveCSS("box-shadow",pattern);
          await page.locator("notification-drawer ha-icon-button-prev").click();
          await expect(notification).toHaveCount(0);
        }
      }
    }
    await page.emulateMedia({colorScheme:"light"});
    await prefs(page,{});
    await expect(card).toHaveCSS("box-shadow",native);
    await expect(plain).toHaveCSS("box-shadow","none");
  }finally{
    await ws.call({type:"lovelace/config/save",url_path:"lab-main",config});
    ws.close();
  }
});
test("new shadow choices save and preview automatically",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const before=await read();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:before?.revision??0,entries:{}});
    await page.goto("/mha-theme-park/cards");
    const editor=page.locator("mha-theme-park-editor"),field=editor.locator('ha-select[id="cards.shadow"]');
    await expect(field).toBeVisible();
    for(const value of ["neumorphism-in","neumorphism-out"]){
      await field.click();
      const items=field.locator("ha-dropdown-item");
      const index=await items.evaluateAll((els,v)=>els.findIndex((e:any)=>e.value===v),value);
      expect(index).toBeGreaterThanOrEqual(0);await items.nth(index).click();
      await expect.poll(async()=> (await read()).entries["cards.shadow"]?.value).toBe(value);
      await expect(editor.locator(".sample-card")).toHaveCSS("box-shadow",value.endsWith("-in")?/inset.*inset/:/4px 4px 9px -2px.*-4px -4px 9px -2px/);
    }
    await editor.locator("#module-suspension").click();
    await expect.poll(async()=> (await read()).entries["module.cards.suspended"]?.value).toBe(true);
    expect((await read()).entries["cards.shadow"].value).toBe("neumorphism-out");
    await expect(editor.locator(".sample-card")).toHaveCSS("box-shadow","none");
  }finally{const current=await read();if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:before?.entries??{}});ws.close();}
});
