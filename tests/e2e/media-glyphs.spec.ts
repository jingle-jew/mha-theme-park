import {expect,test} from "@playwright/test";
import {login} from "../lab/provision.mjs";
test("media source glyphs use the accent while brand logos retain their original image",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/media-browser/browser");
  const browse=page.locator("ha-media-player-browse");
  const camera=browse.locator(".child").filter({hasText:"Camera"}).locator("ha-media-browser-thumbnail .image");
  const radio=browse.locator(".child").filter({hasText:"Radio Browser"}).locator("ha-media-browser-thumbnail .image");
  await expect(camera).toBeVisible(); await expect(radio).toBeVisible();
  const original=await camera.evaluate(e=>getComputedStyle(e).backgroundImage);
  const originalRadio=await radio.evaluate(e=>getComputedStyle(e).backgroundImage);
  async function prefs(values:Record<string,string|boolean>){
    await page.evaluate(async values=>{
      const asset="/mha_theme_park/0.1.0-beta.14/mha-theme-park.js";
      const m=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset);
      const r=Object.values(m).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled"in v) as any;
      r.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,apply:"frontend"}]))}]};
      r.loaded=true;r.refresh();r.changed();
    },values);
  }
  for(const color of ["#ff9800","#893cef"]){
    await prefs({"palette.accent":color,"native.settingsIcons":true});
    await expect(camera).toHaveCSS("background-image","none");
    const rgb=color==="#ff9800"?"rgb(255, 152, 0)":"rgb(137, 60, 239)";
    await expect(camera).toHaveCSS("background-color",rgb);
    await expect.poll(()=>camera.evaluate(e=>getComputedStyle(e).maskImage||getComputedStyle(e).getPropertyValue("-webkit-mask-image"))).toContain("/camera/");
    await expect(camera).toHaveCSS("mask-size",/^40%( auto)?$/);
    await expect(radio).toHaveCSS("background-image",originalRadio);
    await expect(radio).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
    await expect(radio).toHaveCSS("mask-image","none");
  }
  await prefs({});
  await expect(camera).toHaveCSS("background-image",original);
  await expect(camera).toHaveCSS("mask-image","none");
  await expect(camera).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
});
