import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
import type {Values} from "../../frontend/src/registry";
import {PNG} from "pngjs";
const clockfaces=["classic","air","outline","editorial","stack","monolith","split","aurora","dial","dot","flip","orbit","eclipse","horizon","liquid-glass"];
declare global {
  interface Window {
    clockLab:{open:(id:string,options?:Values)=>boolean;close:()=>void;weather:(state:string,temperature:number,unit:string)=>void};
  }
}
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{
  server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,strictPort:true},logLevel:"error"});
  await server.listen();
  url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/clockfaces.html";
});
test.afterAll(async()=>{await server?.close();});
test("all fifteen real clockfaces render on mobile and landscape and wake safely",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(url);
  await expect(page.locator("#gallery [data-mha-clockface]")).toHaveCount(15);
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(viewport);
    for(const id of clockfaces){
      expect(await page.evaluate(id=>window.clockLab.open(id,{"screensaver.clockSize":100}),id)).toBe(true);
      const clock=page.locator("dialog[open] [data-mha-clockface]");
      await expect(clock).toHaveAttribute("data-mha-clockface",id);
      await expect(clock).toHaveAttribute("aria-label",/8 °C/);
      await expect(clock.locator("[data-mha-clock-weather=snowy]")).toContainText(/8 °C/);
      const rect=await clock.boundingBox();
      expect(rect).not.toBeNull();
      expect(rect!.x).toBeGreaterThanOrEqual(0);
      expect(rect!.y).toBeGreaterThanOrEqual(0);
      expect(rect!.x+rect!.width).toBeLessThanOrEqual(viewport.width+1);
      expect(rect!.y+rect!.height).toBeLessThanOrEqual(viewport.height+1);
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(0);
    }
  }
  expect(errors).toEqual([]);
});
test("Stack centers date and weather together under both digits",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  for(const viewport of [{width:390,height:844},{width:1280,height:840}]){
    await page.setViewportSize(viewport);
    for(const [date,weather] of [[true,true],[true,false],[false,true],[false,false]] as const){
      await page.evaluate(({date,weather})=>window.clockLab.open("stack",{
        "screensaver.clockDate":date,"screensaver.clockWeather":weather,"screensaver.clockSize":100
      }),{date,weather});
      const clock=page.locator("dialog[open] [data-mha-clockface=stack]");
      const info=clock.locator("[data-mha-stack-info]");
      await expect(clock.locator(":scope > text").nth(0)).toHaveAttribute("x","130");
      await expect(clock.locator(":scope > text").nth(1)).toHaveAttribute("x","130");
      await expect(clock.locator("[data-mha-stack-date]")).toHaveCount(date?1:0);
      await expect(clock.locator("[data-mha-clock-weather]")).toHaveCount(weather?1:0);
      await expect(clock.locator("[data-mha-stack-separator]")).toHaveCount(date&&weather?1:0);
      if(date||weather){
        const centered=async()=>{
          const [face,row]=await Promise.all([clock.boundingBox(),info.boundingBox()]);
          expect(face&&row).toBeTruthy();
          expect(Math.abs((row!.x+row!.width/2)-(face!.x+face!.width/2))).toBeLessThan(1.5);
        };
        await centered();
        if(weather){
          await page.evaluate(()=>window.clockLab.weather("sunny",-123,"°C"));
          await expect(info).toContainText("-123 °C");
          await centered();
          await page.evaluate(()=>window.clockLab.weather("unavailable",0,"°C"));
          await expect(clock.locator("[data-mha-stack-separator]")).toHaveCount(0);
          if(date)await centered();else await expect(info).toHaveCount(0);
          await page.evaluate(()=>window.clockLab.weather("snowy",-8,"°C"));
        }
      }else await expect(info).toHaveCount(0);
      await page.keyboard.press("Escape");
    }
  }
});
test("weather refreshes while the saver remains open and vanishes if unavailable",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>window.clockLab.open("liquid-glass"));
  const clock=page.locator("dialog[open] [data-mha-clockface]");
  await expect(clock).toHaveAttribute("aria-label",/8 °C/);
  await page.evaluate(()=>window.clockLab.weather("sunny",72,"°F"));
  await expect(clock).toHaveAttribute("aria-label",/72 °F/);
  await expect(clock.locator("[data-mha-clock-weather=sunny] text")).toHaveText(/72 °F/);
  await page.evaluate(()=>window.clockLab.weather("unavailable",72,"°F"));
  await expect(clock).not.toHaveAttribute("aria-label",/°F/);
  await expect(clock.locator("[data-mha-clock-weather]")).toHaveCount(0);
  await page.locator("dialog[open] button").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("date, size, opacity, art and position are adjustable",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>window.clockLab.open("horizon",{"screensaver.clockArt":false,"screensaver.kind":"solid","screensaver.color":"#123456","screensaver.clockDate":false,"screensaver.clockWeather":false,"screensaver.clockSize":35,"screensaver.clockOpacity":45,"screensaver.clockPosition":"top","screensaver.clockOled":true}));
  const dialog=page.locator("dialog[open]");
  const clock=dialog.locator("[data-mha-clockface]");
  await expect(clock).toHaveCSS("opacity","0.45");
  await expect(clock).not.toHaveAttribute("aria-label",/°|·/);
  await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("background-color","rgb(18, 52, 86)");
  await expect(dialog.locator("time")).toHaveCSS("align-self","start");
  expect((await clock.boundingBox())!.width).toBeLessThan(500);
  await page.keyboard.press("Escape");
});
test("translucent solid backdrop blurs the real page without filtering the clock",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>{
    const pattern=document.createElement("div");
    pattern.style.cssText="position:fixed;inset:0;background:repeating-linear-gradient(90deg,#000 0 8px,#fff 8px 16px);z-index:1000";
    document.body.append(pattern);
    window.clockLab.open("classic",{"screensaver.backgroundMode":"solid","screensaver.color":"#33445540","screensaver.blur":"0px","screensaver.dim":0});
  });
  const contrast=async()=>{
    const png=PNG.sync.read(await page.screenshot({clip:{x:20,y:20,width:128,height:8}}));
    const red=Array.from({length:128},(_,x)=>png.data[x*4]!);
    return Math.max(...red)-Math.min(...red);
  };
  const sharp=await contrast();
  await page.evaluate(()=>window.clockLab.open("classic",{"screensaver.backgroundMode":"solid","screensaver.color":"#33445540","screensaver.blur":"16px","screensaver.dim":0}));
  const dialog=page.locator("dialog[open]");
  expect(await dialog.evaluate(el=>getComputedStyle(el,"::backdrop").backdropFilter)).toBe("blur(16px)");
  await expect(dialog.locator("time")).toHaveCSS("filter","none");
  expect(sharp).toBeGreaterThan(100);
  expect(await contrast()).toBeLessThan(sharp/2);
  await page.keyboard.press("Escape");
});
test("global background transparency works on original, solid, gradient and image",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  for(const mode of ["original","solid","gradient","image"]){
    for(const transparency of [0,50,100]){
      await page.evaluate(({mode,transparency})=>window.clockLab.open("classic",{
        "screensaver.backgroundMode":mode,"screensaver.backgroundTransparency":transparency,
        "screensaver.color":"#334455","screensaver.end":"#887799","screensaver.image":"/local/photo.jpg",
        "screensaver.blur":"16px","screensaver.dim":0,"screensaver.clockOpacity":100
      }),{mode,transparency});
      const dialog=page.locator("dialog[open]");
      await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("opacity",String(1-transparency/100));
      await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("filter","blur(16px)");
      expect(await dialog.evaluate(el=>getComputedStyle(el,"::backdrop").backdropFilter)).toBe(transparency?"blur(16px)":"none");
      await expect(dialog.locator("[data-mha-clockface]")).toHaveCSS("opacity","1");
      await expect(dialog.locator("time")).toHaveCSS("filter","none");
      await page.keyboard.press("Escape");
    }
  }
});
