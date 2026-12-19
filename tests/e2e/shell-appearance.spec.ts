import {expect,test,type Page} from "@playwright/test";
import {PNG} from "pngjs";
import {login,connect} from "../lab/provision.mjs";
import {localLab,writeValues} from "./local-preferences";

async function pixel(page:Page,x:number,y:number){
 const png=PNG.sync.read(await page.screenshot({scale:"css",animations:"disabled"}));
 const i=(Math.floor(y)*png.width+Math.floor(x))*4;
 return [...png.data.subarray(i,i+3)];
}

test("one wallpaper continues behind the floating sidebar across native and dashboard routes",async({page})=>{
 test.setTimeout(180000);
 const auth=await login(),ws=await connect(auth);
 try{
  const local=await localLab(page,auth,ws);
  await page.setViewportSize({width:1280,height:840});
  const values={"sidebar.floating":true,"sidebar.floatingShadow":"none","background.kind":"solid","background.color":"#9977aa","background.dim":0,"background.blur":"0px"} as const;
  const main=page.locator("home-assistant-main"),drawer=main.locator("ha-drawer").first();
  for(const framed of [false,true])for(const side of ["left","right"]){
   await writeValues(page,{...values,"sidebar.position":side,"frame.enabled":framed,"frame.margin":"16px"});
   for(const path of ["/lab-main/main","/home/overview","/config/dashboard","/mha-theme-park/header"]){
    await page.goto(path);await expect(drawer).toBeVisible();
    await expect.poll(async()=>{const b=(await drawer.boundingBox())!;return pixel(page,side==="left"?b.x+3:b.x+b.width-3,300);}, {message:`${path}, ${side}, framed=${framed}`} ).toEqual([153,119,170]);
   }
  }
  // A transparent wallpaper with dimming must be painted once, not once
  // by the application and again by the native Lovelace background.
  await writeValues(page,{...values,"background.color":"transparent","background.dim":50});
  await page.goto("/lab-main/sub");
  await expect.poll(async()=>{
   const a=await pixel(page,3,700),b=await pixel(page,1000,700);
   return Math.max(...a.map((v,i)=>Math.abs(v-b[i]!)));
  }).toBeLessThanOrEqual(2);
  await writeValues(page,{...values,"module.background.suspended":true});
  await expect.poll(()=>main.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
  expect((await local.read()).entries["background.color"]?.value).toBe("#9977aa");
  await local.write({});
  await expect.poll(()=>main.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
 }finally{ws.close();}
});

test("native header transparency and blur expose the same wallpaper as the sidebar band",async({page,browserName},info)=>{
 test.setTimeout(180000);
 const auth=await login(),ws=await connect(auth);
 try{
  await localLab(page,auth,ws);
  await page.setViewportSize({width:1280,height:840});
  await page.route("**/local/mha-header-pattern.svg",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="840"><defs><pattern id="p" width="16" height="16" patternUnits="userSpaceOnUse"><path fill="#f00" d="M0 0h8v16H0z"/><path fill="#00f" d="M8 0h8v16H8z"/></pattern></defs><path fill="url(#p)" d="M0 0h1280v840H0z"/></svg>'}));
  const values={"sidebar.floating":true,"sidebar.floatingShadow":"none","background.kind":"image","background.image":"/local/mha-header-pattern.svg","background.dim":0,"background.blur":"0px","header.sameAsPage":false,"header.color":"#ffffff","header.opacity":0,"header.blur":"0px"} as const;
  const bar=page.locator(".top-app-bar:visible,hass-subpage .toolbar:visible,hass-tabs-subpage .toolbar:visible").first();
  const sample=async()=>{
   const box=await bar.boundingBox();
   if(!box)return {contrast:NaN,green:NaN};
   const png=PNG.sync.read(await page.screenshot({scale:"css",animations:"disabled"}));
   const colors=[];
   for(let x=Math.ceil(box.x+box.width*.35);x<box.x+box.width*.65;x++){
    const i=(Math.floor(box.y+box.height/2)*png.width+x)*4;
    colors.push([png.data[i]!,png.data[i+1]!,png.data[i+2]!]);
   }
   const mean=colors.reduce((s,p)=>s+p[0]!,0)/colors.length;
   return {contrast:Math.sqrt(colors.reduce((s,p)=>s+(p[0]!-mean)**2,0)/colors.length),green:colors.reduce((s,p)=>s+p[1]!,0)/colors.length};
  };
  for(const path of ["/config/dashboard","/config/repairs","/history","/mha-theme-park/header"]){
   await writeValues(page,values);await page.goto(path);await expect(bar).toBeVisible();
   await expect.poll(async()=>(await sample()).contrast,{message:`transparent ${path}`}).toBeGreaterThan(90);
   await writeValues(page,{...values,"header.opacity":50});
   await expect.poll(async()=>(await sample()).green).toBeGreaterThan(115);
   await expect.poll(async()=>(await sample()).green).toBeLessThan(140);
   await writeValues(page,{...values,"header.opacity":100});
   await expect.poll(async()=>(await sample()).green).toBeGreaterThan(245);
   await writeValues(page,{...values,"header.blur":"16px"});
   await expect.poll(()=>bar.evaluate(e=>getComputedStyle(e,"::before").backdropFilter)).toBe("blur(16px)");
   // Linux software renderers do not reliably render backdrop filters.
   // Keep opacity pixel checks and computed filter checks on every engine;
   // verify the rendered blur on Chromium, without claiming Safari coverage.
   if(browserName==="chromium")
    await expect.poll(async()=>(await sample()).contrast,{message:`blurred ${path}`}).toBeLessThan(20);
   else info.annotations.push({type:"limitation",description:`Rendered backdrop blur on ${path} is not validated by the Linux ${browserName} renderer.`});
  }
  await page.screenshot({path:info.outputPath("native-header-blurred.png"),scale:"css"});
  await writeValues(page,{});
  await expect.poll(()=>page.locator("home-assistant-main [data-mha-native-header-band]").count()).toBe(0);
 }finally{ws.close();}
});

test("translucent native headers reveal scrolling content without shifting its initial position",async({page,browserName})=>{
 test.setTimeout(180000);
 const auth=await login(),ws=await connect(auth);
 try{
  await localLab(page,auth,ws);
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:840});
   for(const path of ["/config/dashboard","/config/repairs","/history","/mha-theme-park/header"]){
    const values={"sidebar.floating":width>870,"header.sameAsPage":false,"header.opacity":0,"header.blur":"0px","background.kind":"solid","background.color":"#9977aa"};
    await writeValues(page,values);
    await page.goto(path);
    const bar=page.locator(".top-app-bar:visible,hass-subpage .toolbar:visible,hass-tabs-subpage .toolbar:visible").first();
    await expect(bar).toBeVisible();
    const probe=await bar.evaluate(e=>{
     const root=e.getRootNode() as ShadowRoot;
     const scroll=root.querySelector<HTMLElement>(".top-app-bar-fixed-adjust:not(.top-app-bar-fixed-adjust--pane),.content:not(.not-scrollable)")!;
     const demonstration=document.createElement("div");
     demonstration.dataset.mhaScrollProbe="";
     demonstration.style.cssText="height:1200px;flex:none;background:repeating-linear-gradient(90deg,#f00 0 8px,#00f 8px 16px)";
     scroll.prepend(demonstration);
     return {start:demonstration.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom};
    });
    expect(probe.start,`initial content ${path}`).toBeGreaterThanOrEqual(probe.bottom-1);
    await bar.evaluate(e=>{const root=e.getRootNode() as ShadowRoot;root.querySelector<HTMLElement>("[data-mha-scroll-probe]")!.parentElement!.scrollTop=180;});
    const contrast=async()=>{
     const b=await bar.boundingBox();
     if(!b)return NaN;
     const png=PNG.sync.read(await page.screenshot({scale:"css",animations:"disabled"}));
     const reds=[];
     for(let x=Math.ceil(b.x+b.width*.35);x<b.x+b.width*.65;x++)reds.push(png.data[(Math.floor(b.y+b.height-6)*png.width+x)*4]!);
     const mean=reds.reduce((s,v)=>s+v,0)/reds.length;
     return Math.sqrt(reds.reduce((s,v)=>s+(v-mean)**2,0)/reds.length);
    };
    await expect.poll(contrast,{message:`scrolling content under ${path}, width=${width}`}).toBeGreaterThan(90);
    await writeValues(page,{...values,"header.blur":"16px"});
    await expect.poll(()=>bar.evaluate(e=>getComputedStyle(e,innerWidth>870?"::before":null).backdropFilter)).toBe("blur(16px)");
    if(browserName==="chromium")await expect.poll(contrast,{message:`blurred scrolling content ${path}, width=${width}`}).toBeLessThan(20);
    await writeValues(page,{});
    await expect.poll(()=>bar.evaluate(e=>{
     const root=e.getRootNode() as ShadowRoot,probe=root.querySelector<HTMLElement>("[data-mha-scroll-probe]")!;
     return probe.parentElement!.getBoundingClientRect().top-e.getBoundingClientRect().bottom;
    })).toBeGreaterThanOrEqual(-1);
   }
  }
 }finally{ws.close();}
});
