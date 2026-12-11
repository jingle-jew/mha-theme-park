import {writeValues} from "./local-preferences";
import { expect, test } from "@playwright/test";
import { login } from "../lab/provision.mjs";

test("Material tile slider preserves native endpoints and missing-value semantics",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/lab-alt/alternate");
  const host=page.locator("hui-tile-card ha-control-slider").first();
  await expect(host).toBeVisible();
  // Native numeric tile with client-only values. No service calls or
  // persistent dashboard edits. Record HA's missing-value semantics first:
  // older frontends clamp it to the minimum instead of removing aria-valuenow.
  const preferences=async(style:string)=>writeValues(page,{"tiles.slider":style});
  const slider=host.locator("#slider"),track=slider.locator(".slider-track-background");
  const set=async(value:number|null,showHandle:boolean)=>host.evaluate(async(e:any,{value,showHandle})=>{
    e.min=1;e.max=100;e.value=value===null?undefined:value;e.showHandle=showHandle;await e.updateComplete;
  },{value,showHandle});
  await set(null,false);
  const nativeMissingValue=await slider.getAttribute("aria-valuenow");
  expect([null,"1"]).toContain(nativeMissingValue);
  await set(50,true);
  await preferences("material");
  await expect(track).toHaveCSS("height","16px");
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
  expect(await slider.getAttribute("aria-valuenow")).toBe(nativeMissingValue);
  await expect(track).toHaveCSS("height","16px");
  if(nativeMissingValue===null){
    await expect(track).toHaveCSS("left","0px");
    await expect(track).toHaveCSS("right","0px");
    await expect(slider.locator(".slider-track-bar")).toHaveCSS("visibility","hidden");
    await expect.poll(()=>slider.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
  }else{
    await expect(slider.locator(".slider-track-bar")).toHaveCSS("visibility","visible");
    await expect.poll(()=>slider.evaluate(e=>getComputedStyle(e,"::before").content)).toBe('""');
  }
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
