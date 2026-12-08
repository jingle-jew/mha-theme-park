import { expect, test } from "@playwright/test";
import { login } from "../lab/provision.mjs";

test("Material tile slider keeps the full handle and thin track at endpoints and when off",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/lab-alt/alternate");
  const host=page.locator("hui-tile-card ha-control-slider").first();
  await expect(host).toBeVisible();
  // A native control in a tile feature, with client-only simulated brightness
  // values. No service calls and no persistent dashboard edits.
  const preferences=async(style:string)=>page.evaluate(async ({style,asset})=>{
    const module=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset);
    const runtime=Object.values(module).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    runtime.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:{"tiles.slider":{value:style,apply:"frontend"}}}]};
    runtime.loaded=true;runtime.refresh();runtime.changed();
  },{style,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
  await preferences("material");
  const slider=host.locator("#slider"),track=slider.locator(".slider-track-background");
  await expect(track).toHaveCSS("height","16px");
  const set=async(value:number|null,showHandle:boolean)=>host.evaluate(async(e:any,{value,showHandle})=>{
    e.min=1;e.max=100;e.value=value===null?undefined:value;e.showHandle=showHandle;await e.updateComplete;
  },{value,showHandle});
  for(const value of [1,2,50,97,100]){
    await set(value,true);
    await expect(slider).toHaveCSS("overflow","visible");
    await expect(track).toHaveCSS("height","16px");
    const handle=await slider.evaluate(e=>{
      const s=getComputedStyle(e,"::before");return {left:parseFloat(s.left),width:parseFloat(s.width),height:parseFloat(s.height),total:e.getBoundingClientRect().width,content:s.content};
    });
    expect(handle.content).toBe('""');
    expect(handle.height).toBeGreaterThan(16);
    expect(handle.left-handle.width/2).toBeGreaterThanOrEqual(-0.1);
    expect(handle.left+handle.width/2).toBeLessThanOrEqual(handle.total+0.1);
  }
  await set(null,false);
  await expect(slider).not.toHaveAttribute("aria-valuenow",/./);
  await expect(track).toHaveCSS("height","16px");
  await expect(track).toHaveCSS("left","0px");
  await expect(track).toHaveCSS("right","0px");
  await expect(slider.locator(".slider-track-bar")).toHaveCSS("visibility","hidden");
  await expect.poll(()=>slider.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
  await set(50,true);
  await expect.poll(()=>slider.evaluate(e=>getComputedStyle(e,"::before").content)).toBe('""');
  await expect(slider.locator(".slider-track-bar")).toHaveCSS("visibility","visible");
  // A generic numeric tile with a known value must not be mistaken for an off light.
  await set(50,false);
  await expect.poll(()=>slider.evaluate(e=>getComputedStyle(e,"::before").content)).toBe('""');
  await preferences("oneui");
  await expect(slider).toHaveCSS("border-radius","999px");
  await expect(track).not.toHaveCSS("height","16px");
  await preferences("native");
  await expect(host.locator("style[data-mha=shadow]")).toHaveCount(0);
});
