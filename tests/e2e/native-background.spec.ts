import {expect,test} from "@playwright/test";
import {PNG} from "pngjs";
import {login,connect} from "../lab/provision.mjs";
import {localLab} from "./local-preferences";
import type {Entries,Entry} from "../../frontend/src/registry";
const entry=(value:Entry["value"]):Entry=>({value,apply:"frontend"});

test("wallpaper follows Home Assistant light and dark mode without reloading",async({page},info)=>{
 const auth=await login(),ws=await connect(auth);
 try {
  const local=await localLab(page,auth,ws);
  const shared:Entries={"background.kind":entry("solid"),"background.color":entry("#dce8fa")};
  const variants:Entries={
   ...shared,
   "background.color@light":entry("#b9ddf5"),
   "background.kind@dark":entry("gradient"),
   "background.color@dark":entry("#172554"),
   "background.end@dark":entry("#334155"),
   "background.angle@dark":entry(0),
  };
  await local.write(variants);
  const ha=page.locator("home-assistant");
  const app=page.locator("home-assistant-main");
  const paint=(property:"backgroundColor"|"backgroundImage")=>app.evaluate((el,key)=>getComputedStyle(el,"::before")[key],property);
  const setDark=async(dark:boolean)=>{
   await ha.evaluate((el,dark)=>el.dispatchEvent(new CustomEvent("settheme",{detail:{dark},bubbles:true,composed:true})),dark);
   await expect.poll(()=>ha.evaluate(el=>(el as HTMLElement & {hass:{themes:{darkMode:boolean}}}).hass.themes.darkMode)).toBe(dark);
  };
  for(const path of ["/lab-main/main","/config"]){
   await page.goto(path);
   await expect(page.locator("home-assistant-main partial-panel-resolver")).toBeVisible();
   await setDark(false);
   await expect.poll(()=>paint("backgroundColor")).toBe("rgb(185, 221, 245)");
   if(path==="/lab-main/main") await page.screenshot({path:info.outputPath("light.png")});
   await setDark(true);
   await expect.poll(()=>paint("backgroundImage")).toContain("linear-gradient(0deg, rgb(23, 37, 84), rgb(51, 65, 85))");
   if(path==="/lab-main/main") await page.screenshot({path:info.outputPath("dark.png")});
   await setDark(false);
   await expect.poll(()=>paint("backgroundColor")).toBe("rgb(185, 221, 245)");
   // The dimming layer may still be present above the solid paint.
   await expect.poll(()=>paint("backgroundImage")).toMatch(/\bnone$/);
  }
  await setDark(true);
  await local.write(shared);
  await expect.poll(()=>paint("backgroundColor")).toBe("rgb(220, 232, 250)");
  await local.write({...variants,"module.background.suspended":entry(true)});
  await expect.poll(()=>app.evaluate(el=>getComputedStyle(el,"::before").content)).toBe("none");
 }finally{ws.close();}
});

test("global wallpaper covers native pages, filters consistently and restores native surfaces",async({page})=>{
 test.setTimeout(120_000);
 const auth=await login(),ws=await connect(auth);
 try {
  const local=await localLab(page,auth,ws);
  await page.setViewportSize({width:390,height:844});
  const base:Entries={"module.background.suspended":entry(false),"background.kind":entry("solid"),"background.color":entry("#2468a0"),"background.dim":entry(0),"background.blur":entry("0px"),"module.global.suspended":entry(false),"native.settingsCards":entry(true)};
  await local.write(base);
  const panel=page.locator("home-assistant-main partial-panel-resolver");
  const app=page.locator("home-assistant-main");
  for(const path of ["/config","/config/integrations","/config/automation/dashboard","/config/system","/history","/logbook","/todo","/calendar","/media-browser/browser","/developer-tools/state","/mha-theme-park/background"]){
   await page.goto(path);await expect(panel).toBeVisible();
   await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").backgroundColor)).toBe("rgb(36, 104, 160)");
   await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").pointerEvents)).toBe("none");
   if(path==="/calendar") {
    await expect(page.locator("ha-full-calendar #calendar")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
    await expect.poll(async()=>{const [r,,b]=await marginPixel();return b!-r!;}).toBeGreaterThan(70);
   }
   if(["/history","/logbook","/calendar","/mha-theme-park/background"].includes(path))
    await page.screenshot({path:test.info().outputPath("wallpaper-"+path.split("/")[1]+".png")});
  }
  await page.goto("/config");
  const card=page.locator("ha-config-dashboard ha-card").first();await expect(card).toBeVisible();
  await expect(card).not.toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  // Check the rendered wallpaper in the exposed margin, not just an injected rule.
  async function marginPixel(){
   const card=page.locator("ha-config-dashboard ha-card").first();
   const hasCard=await card.count()>0;
   const box=(await (hasCard?card:panel).boundingBox())!;
   const x=hasCard?Math.max(0,box.x-4):box.x+4;
   const png=PNG.sync.read(await page.screenshot({scale:"css"}));
   const ratio=png.width/page.viewportSize()!.width;
   const i=(Math.floor(300*ratio)*png.width+Math.floor(x*ratio))*4;
   return [...png.data.subarray(i,i+3)];
  }
  await expect.poll(marginPixel).toEqual([36,104,160]);
  await page.screenshot({path:test.info().outputPath("native-settings-background.png"),fullPage:true});
  await page.setViewportSize({width:1024,height:844});
  await expect.poll(marginPixel).toEqual([36,104,160]);
  await page.setViewportSize({width:390,height:844});
  await local.write({...base,"background.kind":entry("gradient"),"background.end":entry("#112233"),"background.angle":entry(0),"background.blur":entry("8px"),"background.dim":entry(50)});
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").backgroundImage)).toContain("linear-gradient(0deg");
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").filter)).toBe("blur(8px)");
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").backgroundImage)).toContain("0.5");
  await local.write({...base,"background.kind":entry("image"),"background.image":entry("/static/icons/favicon-192x192.png")});
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").backgroundImage)).toContain("/static/icons/favicon-192x192.png");
  await local.write({...base,"module.background.suspended":entry(true)});
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
  await local.write({});
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
  await expect.poll(marginPixel).not.toEqual([36,104,160]);
  await local.write(base);await page.goto("/lab-main/main");
  const wallpaper=page.locator("hui-root hui-view-background");await expect(wallpaper).toBeAttached();
  await expect.poll(()=>wallpaper.evaluate(e=>getComputedStyle(e).getPropertyValue("--view-background").trim())).toBe("#2468a0");
  await expect.poll(()=>app.evaluate(e=>getComputedStyle(e,"::before").backgroundColor)).toBe("rgb(36, 104, 160)");
  await expect(wallpaper).toHaveCSS("opacity","0");
 }finally{ws.close();}
});

test("wallpaper zoom and drag persist with matching preview and shell anchors",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 try {
  const local=await localLab(page,auth,ws);
  const base:Entries={"module.background.suspended":entry(false),"background.kind":entry("image"),"background.image":entry("/static/icons/favicon-192x192.png")};
  await local.write(base);
  await page.goto("/mha-theme-park/background");
  const preview=page.locator(".wallpaper-editor"),image=preview.locator("img");
  const shell=()=>page.locator("home-assistant-main").evaluate(el=>{
   const s=getComputedStyle(el,"::before");
   // Firefox expands the size for both the dimming layer and the image.
   return [s.backgroundSize.split(",").at(-1)?.trim(),s.backgroundPosition.split(",").at(-1)?.trim(),s.transform,s.clipPath];
  });
  await expect(image).toHaveCSS("object-fit","cover");
  await expect.poll(shell).toEqual(["cover","50% 50%","none","none"]);
  await expect.poll(()=>image.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.locator('[id="background.zoom"]').evaluate(el=>{
    (el as HTMLInputElement).value="200";
    el.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await expect(image).toHaveCSS("transform","matrix(2, 0, 0, 2, 0, 0)");
  await preview.scrollIntoViewIfNeeded();
  const box=(await preview.boundingBox())!;
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+box.width/4,y,{steps:6});
  await page.mouse.up();
  await expect.poll(async()=>(await local.read()).entries["background.positionX"]?.value).toBe(25);
  expect((await local.read()).entries["background.positionY"]).toBeUndefined();
  await page.reload();
  await expect(image).toHaveCSS("object-position","25% 50%");
  await expect.poll(shell).toEqual(["cover","25% 50%","matrix(2, 0, 0, 2, 0, 0)",expect.stringContaining("inset(")]);
  await page.setViewportSize({width:390,height:844});
  await local.write({...base,"background.fit":entry("contain"),"background.positionY":entry(0)});
  await expect(image).toHaveCSS("object-fit","contain");
  await expect.poll(shell).toEqual(["contain","50% 0%","none","none"]);
  await expect.poll(async()=>{const b=(await preview.boundingBox())!;return b.width/b.height;}).toBeCloseTo(390/844,2);
 }finally{ws.close();}
});
