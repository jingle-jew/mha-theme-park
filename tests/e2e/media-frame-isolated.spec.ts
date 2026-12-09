import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,strictPort:true},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/media-frame.html";});
test.afterAll(async()=>{await server?.close();});
test("media footer follows frame bounds with both sidebar positions and restores native geometry",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).mediaFrame);
 const panel=page.locator("ha-panel-media-browser"),player=page.locator("ha-bar-media-player"),browser=page.locator("ha-media-player-browse");
 for(const width of [1280,1000])for(const right of [false,true]){
  await page.setViewportSize({width,height:700});await page.evaluate(right=>(window as any).mediaFrame.set(true,false,right),right);
  const p=(await panel.boundingBox())!,f=(await player.boundingBox())!,b=(await browser.boundingBox())!;
  expect(f.x).toBeCloseTo(p.x,0);expect(f.width).toBeCloseTo(p.width,0);expect(f.y+f.height).toBeCloseTo(686,0);expect(b.y+b.height).toBeCloseTo(f.y,0);
  await browser.evaluate(e=>e.scrollTop=1000);expect(await browser.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);expect(await player.boundingBox()).toEqual(f);
  await expect(player.getByRole("button",{name:"Choose player"})).toBeVisible();
 }
 await page.evaluate(()=>(window as any).mediaFrame.set(false));await expect(player).toHaveCSS("position","fixed");
 await page.setViewportSize({width:390,height:660});await page.evaluate(()=>(window as any).mediaFrame.set(false,true));await expect(player).toHaveCSS("height","57px");await expect(player).toHaveCSS("position","fixed");
});

test("floating player reserves its own row and inherits card appearance on desktop and mobile",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).mediaFrame);
 const panel=page.locator("ha-panel-media-browser"),player=page.locator("ha-bar-media-player"),browser=page.locator("ha-media-player-browse");
 const values={"cards.color":"#336699","cards.opacity":70,"cards.blur":"6px","cards.border":"#123456","cards.borderWidth":"2px","cards.shadow":"soft"};
 for(const [width,framed,right,narrow,safeBottom] of [[1280,true,false,false,0],[1280,true,true,false,0],[1000,false,false,false,0],[390,false,false,true,20],[320,false,false,true,0]] as const){
  await page.setViewportSize({width,height:700});
  await page.evaluate(([framed,right,narrow,values,safeBottom])=>{document.querySelector<HTMLElement>("#shell")?.style.setProperty("--ha-card-border-radius","24px");(window as any).mediaFrame.set(framed,narrow,right,true,values,safeBottom);},[framed,right,narrow,values,safeBottom] as const);
  const p=(await panel.boundingBox())!,f=(await player.boundingBox())!,b=(await browser.boundingBox())!;
  expect(f.x-p.x).toBeCloseTo(12,0);expect(p.width-f.width).toBeCloseTo(24,0);expect(p.y+p.height-f.y-f.height).toBeCloseTo(12+safeBottom,0);expect(b.y+b.height).toBeCloseTo(f.y,0);
  await expect(player).toHaveCSS("border-radius","24px");await expect(player).toHaveCSS("border-top-width","2px");await expect(player).toHaveCSS("border-top-color","rgb(18, 52, 86)");await expect(player).toHaveCSS("backdrop-filter","blur(6px)");await expect(player).not.toHaveCSS("box-shadow","none");
  await expect(player.getByRole("button",{name:"Choose player"})).toBeVisible();
  await browser.evaluate(e=>e.scrollTop=1000);expect(await player.boundingBox()).toEqual(f);
  await page.evaluate(([framed,right,narrow])=>(window as any).mediaFrame.set(framed,narrow,right,false),[framed,right,narrow]);
  await expect(player).toHaveCSS("border-radius","0px");await expect(player).toHaveCSS("position",framed?"relative":"fixed");
 }
});

test("floating media player matches the card shadow for every preset and inherited theme",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).mediaFrame);
 await page.setViewportSize({width:1280,height:800});
 const player=page.locator("ha-bar-media-player"),card=page.locator("ha-panel-media-browser ha-card");
 const shadow=()=>card.evaluate(e=>getComputedStyle(e).boxShadow);
 for(const inherited of ["", "0 5px 12px rgb(0 0 0 / .25)"]){
  await page.evaluate(inherited=>{const shell=document.querySelector<HTMLElement>("#shell")!;shell.style.setProperty("--ha-box-shadow-m","0 9px 24px red");if(inherited)shell.style.setProperty("--ha-card-box-shadow",inherited);else shell.style.removeProperty("--ha-card-box-shadow");},inherited);
  for(const preset of [undefined,"none","soft","lifted","neumorphism-in","neumorphism-out"]){
   await page.evaluate(preset=>(window as any).mediaFrame.set(true,false,false,true,preset===undefined?{}:{"cards.shadow":preset,"cards.color":"#ddeeff","cards.opacity":70}),preset);
   await expect(player).toHaveCSS("box-shadow",await shadow());
   if(preset==="none"||(preset===undefined&&!inherited))await expect(player).toHaveCSS("box-shadow","none");
   else await expect(player).not.toHaveCSS("box-shadow","none");
  }
 }
});
