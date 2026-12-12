import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
import type {Values} from "../../frontend/src/registry";
import {PNG} from "pngjs";
const clockfaces=["classic","air","outline","editorial","stack","monolith","split","aurora","dial","dot","flip","orbit","eclipse","horizon","liquid-glass"];
declare global {
  interface Window {
    clockLab:{open:(id:string,options?:Values)=>boolean;openReady:(id:string,options?:Values)=>Promise<boolean>;close:()=>void;weather:(state:string,temperature:number,unit:string)=>void};
  }
}
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{
  server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,strictPort:true},logLevel:"error"});
  await server.listen();
  url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/clockfaces.html";
});
test.afterAll(async()=>{await server?.close();});
test("screensaver completes the background entrance before starting clock animations",async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,8,9,41,0));
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  const start=await page.evaluate(()=>{
    window.clockLab.open("classic",{"screensaver.backgroundMode":"solid","screensaver.color":"#334455","screensaver.backgroundTransparency":40,"screensaver.blur":"16px","screensaver.dim":30});
    const dialog=document.querySelector<HTMLDialogElement>("dialog[open]")!;
    const background=dialog.querySelector<HTMLElement>("[data-mha-saver-background]")!;
    const veil=dialog.querySelector<HTMLElement>("[data-mha-saver-veil]")!;
    const a=background.getAnimations()[0]!,v=veil.getAnimations()[0]!;
    for(const anim of [a,v]){anim.pause();anim.currentTime=0;}
    const initial={opacity:Number(getComputedStyle(background).opacity),filter:getComputedStyle(background).filter,dim:getComputedStyle(veil).backgroundColor};
    a.currentTime=300;v.currentTime=300;
    const middle={opacity:Number(getComputedStyle(background).opacity),filter:getComputedStyle(background).filter,dim:getComputedStyle(veil).backgroundColor};
    return {initial,middle,hasClock:!!dialog.querySelector("[data-mha-clockface]"),entering:dialog.hasAttribute("data-mha-saver-entering")};
  });
  expect(start.initial).toEqual({opacity:0,filter:"blur(0px)",dim:"rgba(0, 0, 0, 0)"});
  expect(start.middle.opacity).toBeCloseTo(.3,2);
  expect(start.middle.filter).toBe("blur(8px)");
  expect(Number(start.middle.dim.match(/([\d.]+)\)$/)?.[1])).toBeCloseTo(.15,2);
  expect(start.hasClock).toBe(false);
  expect(start.entering).toBe(true);
  await page.clock.setFixedTime(new Date(2026,11,8,9,42,0));
  const dialog=page.locator("dialog[open]");
  await dialog.locator("[data-mha-saver-background]").evaluate(el=>el.getAnimations().forEach(a=>a.finish()));
  await expect(dialog.locator("[data-mha-clockface]")).toHaveCount(0);
  await page.evaluate(()=>window.clockLab.weather("sunny",14,"°C"));
  const end=await dialog.evaluate(async el=>{
    const done=new Promise<void>(resolve=>el.addEventListener("mha-saver-ready",()=>resolve(),{once:true}));
    el.querySelector("[data-mha-saver-veil]")!.getAnimations().forEach(a=>a.finish());
    await done;
    const face=el.querySelector("[data-mha-clockface]")!;
    return {
      label:face.getAttribute("aria-label"),
      time:face.querySelector("[data-mha-digits]")!.textContent,
      opacity:getComputedStyle(el.querySelector("[data-mha-saver-background]")!).opacity,
      blur:getComputedStyle(el,"::backdrop").backdropFilter,
      animations:face.getAnimations({subtree:true}).length,
      entering:el.hasAttribute("data-mha-saver-entering")
    };
  });
  expect(end.label).toContain("14 °C");
  expect(end.time).toBe("09:42");
  expect(end.opacity).toBe("0.6");
  expect(end.blur).toBe("blur(16px)");
  expect(end.animations).toBeGreaterThan(0);
  expect(end.entering).toBe(false);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
});
test("entrance cancels safely on wake and respects disabled and reduced motion",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>{
    window.clockLab.open("aurora");
    window.clockLab.close();
    window.clockLab.open("dial",{"screensaver.clockAnimated":false});
  });
  const dialog=page.locator("dialog[open]");
  await expect(dialog).toHaveAttribute("data-mha-saver-ready","");
  await expect(dialog.locator("[data-mha-clockface=dial]")).toHaveCount(1);
  await page.waitForTimeout(750);
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.clockLab.open("aurora"));
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(dialog).toHaveAttribute("data-mha-saver-ready","");
  await expect(dialog.locator("[data-mha-clockface=aurora]")).toHaveCount(1);
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.clockLab.open("classic",{"screensaver.clock":false}));
  await expect(dialog).toHaveAttribute("data-mha-saver-ready","");
  await expect(dialog.locator("[data-mha-clockface]")).toHaveCount(0);
  await page.keyboard.press("Escape");
});
test("all fifteen real clockfaces render on mobile and landscape and wake safely",async({page})=>{
  test.setTimeout(Math.max(test.info().timeout,180000));
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(url);
  await expect(page.locator("#gallery [data-mha-clockface]")).toHaveCount(15);
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(viewport);
    for(const id of clockfaces){
      expect(await page.evaluate(id=>window.clockLab.openReady(id,{"screensaver.clockSize":100,"screensaver.clockAnimated":false}),id)).toBe(true);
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
      await page.evaluate(({date,weather})=>window.clockLab.openReady("stack",{
        "screensaver.clockDate":date,"screensaver.clockWeather":weather,"screensaver.clockSize":100
      }),{date,weather});
      const clock=page.locator("dialog[open] [data-mha-clockface=stack]");
      const info=clock.locator("[data-mha-stack-info]");
      await expect(clock.locator("foreignObject")).toHaveCount(0);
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
test("Horizon and Split metadata use the clock axes and Stack stays anchored throughout the depth animation",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  for(const viewport of [{width:390,height:844},{width:1280,height:720}]){
    await page.setViewportSize(viewport);
    for(const face of ["horizon","split","stack"]){
      const result=await page.evaluate(async face=>{
        await window.clockLab.openReady(face);
        const root=document.querySelector<SVGSVGElement>("dialog[open] [data-mha-clockface]")!;
        const rect=root.getBoundingClientRect();
        return [...root.querySelectorAll<SVGGElement>("[data-mha-depth]")].map(el=>{
          const a=el.getAnimations()[0]!;
          a.pause();
          const delay=Number(a.effect!.getTiming().delay);
          const row=el.querySelector<SVGGElement>("[data-mha-info-row]")??el;
          const samples=[];
          for(const phase of [0,.125,.25,.5,.75,1]){
            a.currentTime=delay+950*phase;
            const r=row.getBoundingClientRect();
            samples.push({x:(r.x+r.width/2-rect.x)/rect.width*260,y:(r.y+r.height/2-rect.y)/rect.height*190});
          }
          return {kind:el.dataset.mhaDepth,samples,foreign:!!el.querySelector("foreignObject"),fill:el.querySelector("text")?.getAttribute("fill")};
        });
      },face);
      expect(result).toHaveLength(face==="stack"?1:2);
      for(const row of result){
        expect(row.foreign).toBe(false);
        const expectedX=face==="split"?(row.kind==="date"?65:195):130;
        for(const sample of row.samples){
          expect(Math.abs(sample.x-expectedX)).toBeLessThan(1.5);
          expect(Math.abs(sample.y-row.samples.at(-1)!.y)).toBeLessThan(2);
        }
        if(face==="split")expect(row.fill).toBe(row.kind==="date"?"#252a37":"#ded8cf");
      }
      if(face==="split"){
        const [date,weather]=result;
        expect(Math.abs(date!.samples.at(-1)!.y-weather!.samples.at(-1)!.y)).toBeLessThan(3);
      }
      await page.keyboard.press("Escape");
    }
  }
});
test("weather refreshes while the saver remains open and vanishes if unavailable",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>window.clockLab.openReady("liquid-glass"));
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
  await page.evaluate(()=>window.clockLab.openReady("horizon",{"screensaver.clockArt":false,"screensaver.kind":"solid","screensaver.color":"#123456","screensaver.clockDate":false,"screensaver.clockWeather":false,"screensaver.clockSize":35,"screensaver.clockOpacity":45,"screensaver.clockPosition":"top","screensaver.clockOled":true}));
  const dialog=page.locator("dialog[open]");
  const clock=dialog.locator("[data-mha-clockface]");
  await expect(clock).toHaveCSS("opacity","0.45");
  await expect(clock).not.toHaveAttribute("aria-label",/°|·/);
  await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("background-color","rgb(18, 52, 86)");
  await expect(dialog.locator("time")).toHaveCSS("align-self","start");
  expect((await clock.boundingBox())!.width).toBeLessThan(500);
  await page.keyboard.press("Escape");
});
test("translucent solid backdrop blurs the real page without filtering the clock",async({page,browserName},info)=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(async()=>{
    const pattern=document.createElement("div");
    pattern.style.cssText="position:fixed;inset:0;background:repeating-linear-gradient(90deg,#000 0 8px,#fff 8px 16px);z-index:1000";
    document.body.append(pattern);
    await window.clockLab.openReady("classic",{"screensaver.backgroundMode":"solid","screensaver.color":"#33445540","screensaver.blur":"0px","screensaver.dim":0});
  });
  const contrast=async()=>{
    const png=PNG.sync.read(await page.screenshot({clip:{x:20,y:20,width:128,height:8}}));
    const red=Array.from({length:128},(_,x)=>png.data[x*4]!);
    return Math.max(...red)-Math.min(...red);
  };
  const sharp=await contrast();
  await page.evaluate(()=>window.clockLab.openReady("classic",{"screensaver.backgroundMode":"solid","screensaver.color":"#33445540","screensaver.blur":"16px","screensaver.dim":0}));
  const dialog=page.locator("dialog[open]");
  expect(await dialog.evaluate(el=>getComputedStyle(el,"::backdrop").backdropFilter)).toBe("blur(16px)");
  await expect(dialog.locator("time")).toHaveCSS("filter","none");
  expect(sharp).toBeGreaterThan(100);
  // Headless Linux Firefox/WebKit may not composite the native backdrop
  // filter in screenshots. Retain the real pixel assertion on Chromium,
  // and verify the CSS contract on every engine (see docs/testing.md).
  const blurred=await contrast();
  if(browserName==="chromium")expect(blurred).toBeLessThan(sharp/2);
  else info.annotations.push({type:"visual limitation",description:`Headless backdrop pixels: ${sharp} → ${blurred}; CSS blur and unfiltered clock verified`});
  await page.keyboard.press("Escape");
});
test("global background transparency works on original, solid, gradient and image",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  for(const mode of ["original","solid","gradient","image"]){
    for(const transparency of [0,50,100]){
      await page.evaluate(({mode,transparency})=>window.clockLab.openReady("classic",{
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
test("digital entry traces and fades digits once; subsequent ticks change instantly",async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,8,9,41,0));
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  expect(await page.locator("#gallery").evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.evaluate(async()=>{
    // Capture the animations in the same browser task as the ready event.
    // A slow CI worker must not let them finish between Playwright calls.
    await window.clockLab.openReady("classic",{"screensaver.clockDate":false,"screensaver.backgroundMode":"solid","screensaver.color":"#000000","screensaver.dim":0});
    for(const el of document.querySelectorAll("dialog[open] [data-mha-glyph]"))
      for(const a of el.getAnimations()){a.pause();a.currentTime=0;}
  });
  const clock=page.locator("dialog[open] [data-mha-clockface]");
  const glyphs=clock.locator("[data-mha-glyph]");
  await expect(glyphs).toHaveCount(5);
  const animated=()=>glyphs.evaluateAll(els=>els.filter(el=>el.getAnimations().length).map(el=>el.getAttribute("data-mha-glyph")));
  expect(await animated()).toEqual(["0","1","3","4"]);
  // Sample the actual visible glyphs at the start, tracing, and final fill.
  const first=glyphs.first();
  const pixels=async()=>{
    // Sample the visible viewport after the compositor has painted the seek.
    // Firefox can report an SVG tspan bounding box in untransformed user
    // coordinates, so a clip around that box can sample only black pixels.
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const png=PNG.sync.read(await page.screenshot({scale:"css"}));
    let sum=0;for(let i=0;i<png.data.length;i+=4)sum+=png.data[i]!;
    return sum;
  };
  await glyphs.evaluateAll(els=>els.forEach(el=>el.getAnimations().forEach(a=>{a.pause();a.currentTime=0;})));
  await expect(first).toHaveCSS("stroke-opacity","0");
  const initial=await pixels();
  const fade=await first.evaluate(el=>{
    for(const a of el.getAnimations())a.currentTime=150;
    const s=getComputedStyle(el);
    return {stroke:Number(s.strokeOpacity),fill:Number(s.fillOpacity)};
  });
  expect(fade.stroke).toBeGreaterThan(0);
  expect(fade.stroke).toBeLessThan(.25);
  expect(fade.fill).toBeGreaterThan(0);
  expect(fade.fill).toBeLessThan(.1);
  // During the first third, fill must already progress while the outline
  // still has a nonzero dash offset.
  const early=await first.evaluate(el=>{
    for(const a of el.getAnimations())a.currentTime=350;
    const s=getComputedStyle(el);
    return {fill:Number(s.fillOpacity),dash:parseFloat(s.strokeDashoffset)};
  });
  expect(early.fill).toBeGreaterThan(0);
  expect(early.fill).toBeLessThan(.5);
  expect(early.dash).toBeGreaterThan(0);
  expect(early.dash).toBeLessThan(400);
  const earlyPixels=await pixels();
  await first.evaluate(el=>{for(const a of el.getAnimations())a.currentTime=600;});
  const traced=await pixels();
  await glyphs.evaluateAll(els=>els.forEach(el=>el.getAnimations().forEach(a=>a.finish())));
  const filled=await pixels();
  expect(traced).toBeGreaterThan(initial);
  expect(earlyPixels).toBeGreaterThan(initial);
  expect(traced).toBeGreaterThan(earlyPixels);
  expect(filled).toBeGreaterThan(traced);
  await page.clock.setFixedTime(new Date(2026,11,8,9,42,0));
  await expect(clock.locator("[data-mha-digits]")).toHaveText("09:42");
  expect(await animated()).toEqual([]);
  await expect.poll(animated).toEqual([]);
  await page.evaluate(()=>window.clockLab.weather("sunny",14,"°C"));
  await expect(clock.locator("[data-mha-clock-weather=sunny]")).toContainText("14 °C");
  expect(await animated()).toEqual([]);
  await page.keyboard.press("Escape");
});
test("Flip rotates a physical two-sided flap about its hinge, including midnight",async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,8,23,58,0));
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  await page.evaluate(()=>window.clockLab.openReady("flip"));
  const clock=page.locator("dialog[open] [data-mha-clockface=flip]");
  await expect.poll(()=>clock.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.evaluate(()=>{
    // Pause each ephemeral overlay as soon as it is mounted; slow CI
    // must not miss a real 640 ms transition between locator calls.
    const root=document.querySelector("dialog[open] time")!;
    const observer=new MutationObserver(()=>{
      for(const el of root.querySelectorAll("[data-mha-flip-overlay]"))
        for(const a of el.getAnimations({subtree:true}))
          if(a.playState==="running")a.pause();
    });
    observer.observe(root,{childList:true,subtree:true});
  });
  await page.clock.setFixedTime(new Date(2026,11,8,23,59,0));
  const overlay=page.locator("dialog[open] time > [data-mha-flip-overlay]");
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveAttribute("data-mha-flip-overlay","minute");
  expect(await overlay.locator("[data-mha-flip-half=front] text").textContent()).toBe("58");
  expect(await overlay.locator("[data-mha-flip-half=back] text").textContent()).toBe("59");
  expect(await overlay.locator("[data-mha-flip-half=stationary-top] text").textContent()).toBe("59");
  expect(await overlay.locator("[data-mha-flip-half=stationary-old-bottom] text").textContent()).toBe("58");
  const physical=await overlay.evaluate(el=>{
    const scene=el.querySelector<HTMLElement>("[data-mha-flip-scene]")!;
    const flap=el.querySelector<HTMLElement>("[data-mha-flip-flap]")!;
    const front=el.querySelector<HTMLElement>("[data-mha-flip-half=front]")!;
    const back=el.querySelector<HTMLElement>("[data-mha-flip-half=back]")!;
    const hinge=el.querySelector<SVGElement>("[data-mha-flip-hinge]")!;
    const a=flap.getAnimations()[0]!,duration=Number(a.effect!.getTiming().duration);
    const frames=(a.effect as KeyframeEffect).getKeyframes().map(k=>k.transform);
    const sample=(phase:number)=>{
      a.currentTime=duration*phase;
      const matrix=new DOMMatrix(getComputedStyle(flap).transform);
      return {angle:Math.atan2(matrix.m23,matrix.m22)*180/Math.PI,width:front.getBoundingClientRect().width,hinge:hinge.getBoundingClientRect().y};
    };
    return {frames,perspective:parseFloat(getComputedStyle(scene).perspective),style:getComputedStyle(flap).transformStyle,
      front:getComputedStyle(front).backfaceVisibility,back:getComputedStyle(back).backfaceVisibility,
      start:sample(0),middle:sample(.35),impact:sample(.81),rebound:sample(.9)};
  });
  expect(physical.perspective).toBeGreaterThan(0);
  expect(physical.style).toBe("preserve-3d");
  expect(physical.front).toBe("hidden");
  expect(physical.back).toBe("hidden");
  expect(physical.frames).toEqual(["rotateX(0deg)","rotateX(-90deg)","rotateX(-180deg)","rotateX(-174deg)","rotateX(-180deg)"]);
  expect(physical.middle.angle).toBeLessThan(-5);
  expect(physical.middle.width).toBeGreaterThan(physical.start.width);
  expect(Math.abs(physical.impact.angle)).toBeCloseTo(180,0);
  expect(Math.abs(physical.rebound.angle)).toBeCloseTo(174,0);
  expect(physical.middle.hinge).toBeCloseTo(physical.start.hinge,2);
  expect(await overlay.evaluate(el=>el.getAnimations({subtree:true}).length)).toBeGreaterThan(0);
  await overlay.evaluate(el=>el.getAnimations({subtree:true}).forEach(a=>a.finish()));
  await expect(overlay).toHaveCount(0);
  await page.clock.setFixedTime(new Date(2026,11,9,0,0,0));
  await expect(overlay).toHaveCount(2);
  await expect(overlay.filter({has:page.locator("[data-mha-flip-half=front]")})).toHaveCount(2);
  await expect(page.locator('dialog[open] [data-mha-flip-overlay="hour"]')).toHaveCount(1);
  await expect(page.locator('dialog[open] [data-mha-flip-overlay="minute"]')).toHaveCount(1);
  await overlay.evaluateAll(els=>els.forEach(el=>el.getAnimations({subtree:true}).forEach(a=>a.finish())));
  await expect(overlay).toHaveCount(0);
  await expect(clock.locator('[data-mha-flip-panel="hour"] [data-mha-digits]')).toHaveText("00");
  await expect(clock.locator('[data-mha-flip-panel="minute"] [data-mha-digits]')).toHaveText("00");
  await page.clock.setFixedTime(new Date(2026,11,9,0,1,0));
  await expect(overlay).toHaveCount(1);
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(overlay).toHaveCount(0);
  await expect(clock.locator('[data-mha-flip-panel="minute"] [data-mha-digits]')).toHaveCSS("visibility","visible");
  await page.keyboard.press("Escape");
});
test("analog hands start at twelve and land at the correct angle",async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,8,9,41,0));
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  for(const face of ["dial","dot"]){
    const angles=await page.evaluate(async face=>{
      await window.clockLab.openReady(face);
      // Pause before a browser round trip can finish the entrance. Read
      // the rendered SVG matrix: WebKit reports CSS "none" for a static
      // SVG transform attribute even though getCTM() includes its rotation.
      const matrix=(el:SVGGraphicsElement)=>{
        const parent=el.parentElement as unknown as SVGGraphicsElement;
        return parent.getCTM()!.inverse().multiply(el.getCTM()!);
      };
      const hands=Array.from(document.querySelectorAll<SVGGraphicsElement>("dialog[open] [data-mha-hand]")).map(el=>{
        const animation=el.getAnimations()[0];
        if(!animation)throw new Error("Missing hand entrance animation");
        animation.pause();animation.currentTime=0;
        const start=matrix(el);
        return {el,animation,start:[start.a,start.b],angle:Number(el.dataset.angle)};
      });
      for(const hand of hands)hand.animation.finish();
      await Promise.all(hands.map(hand=>hand.animation.finished));
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      return hands.map(({el,start,angle})=>{
        const end=matrix(el);
        return {start,end:[end.a,end.b],angle};
      });
    },face);
    expect(angles).toHaveLength(face==="dial"?3:2);
    for(const hand of angles){
      expect(hand.start[0]).toBeCloseTo(1,3);expect(hand.start[1]).toBeCloseTo(0,3);
      expect(hand.end[0]).toBeCloseTo(Math.cos(hand.angle*Math.PI/180),3);
      expect(hand.end[1]).toBeCloseTo(Math.sin(hand.angle*Math.PI/180),3);
    }
    await page.keyboard.press("Escape");
  }
});
test("artistic surfaces animate separately and stop with the saver or reduced motion",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  const dialog=page.locator("dialog[open]");
  const surfaces=dialog.locator("[data-mha-animated-surface]");
  for(const face of ["aurora","horizon","liquid-glass"]){
    await page.evaluate(face=>window.clockLab.openReady(face,{"screensaver.backgroundMode":"original","screensaver.backgroundTransparency":40,"screensaver.blur":"16px"}),face);
    await expect(surfaces).toHaveCount(face==="horizon"?4:2);
    await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("opacity","0.6");
    await expect(dialog.locator("[data-mha-saver-background]")).toHaveCSS("filter","blur(16px)");
    expect(await surfaces.evaluateAll(els=>els.every(el=>el.getAnimations().some(a=>a.effect?.getTiming().iterations===Infinity)))).toBe(true);
    await page.evaluate(()=>window.clockLab.close());
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
    await page.evaluate(face=>window.clockLab.openReady(face,{"screensaver.backgroundMode":"solid","screensaver.color":"#123456"}),face);
    await expect(surfaces).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await page.evaluate(()=>window.clockLab.openReady("aurora",{"screensaver.clockAnimated":false}));
  await expect(surfaces).toHaveCount(0);
  expect(await dialog.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.clockLab.openReady("aurora"));
  await expect(surfaces).toHaveCount(2);
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(surfaces).toHaveCount(0);
  expect(await dialog.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.clockLab.openReady("dial"));
  expect(await dialog.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.keyboard.press("Escape");
});
test("animated layers cover the entire background at every sampled phase and after resize",async({page})=>{
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  const dialog=page.locator("dialog[open]");
  const surfaces=dialog.locator("[data-mha-animated-surface]");
  for(const face of ["aurora","horizon","liquid-glass"]){
    await page.setViewportSize({width:1280,height:720});
    await page.evaluate(face=>window.clockLab.openReady(face,{"screensaver.backgroundMode":"original","screensaver.blur":"0px"}),face);
    await expect(surfaces).toHaveCount(face==="horizon"?4:2);
    for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:1800,height:360},{width:320,height:1280}]){
      await page.setViewportSize(viewport);
      // The resize observer must update overscan without restarting motion.
      await expect.poll(()=>surfaces.evaluateAll(layers=>layers.every(node=>{
        const layer=node as HTMLElement,parent=layer.parentElement!;
        return layer.offsetWidth>parent.clientWidth&&layer.offsetHeight>parent.clientHeight;
      }))).toBe(true);
      await expect.poll(async()=>{const coverage=await surfaces.evaluateAll(layers=>layers.flatMap(node=>{
        const layer=node as HTMLElement,parent=layer.parentElement!;
        const a=layer.getAnimations()[0]!;
        a.pause();
        const duration=Number(a.effect!.getTiming().duration);
        const result=[];
        for(const phase of [0,.125,.25,.375,.5,.625,.75,.875,1,1.5,2]){
          a.currentTime=duration*phase;
          const s=getComputedStyle(layer);
          const [ox,oy]=s.transformOrigin.split(" ").map(parseFloat);
          const inverse=new DOMMatrix(s.transform).inverse();
          const corners=[[0,0],[parent.clientWidth,0],[0,parent.clientHeight],[parent.clientWidth,parent.clientHeight]];
          result.push(corners.every(([x,y])=>{
            const p=inverse.transformPoint(new DOMPoint(x!-layer.offsetLeft-ox!,y!-layer.offsetTop-oy!));
            return p.x+ox!>=-1&&p.x+ox!<=layer.offsetWidth+1&&p.y+oy!>=-1&&p.y+oy!<=layer.offsetHeight+1;
          }));
        }
        return result;
      }));
      return coverage.every(Boolean);},{message:face+" "+viewport.width+"x"+viewport.height}).toBe(true);
    }
    if(face==="horizon"){
      const ink=dialog.locator("[data-mha-horizon-ink]");
      await expect(ink.locator("[data-mha-digits]")).toHaveAttribute("fill","#fff2df");
      await expect(ink.locator("[data-mha-clock-weather]")).toHaveAttribute("color","#fff2df");
      expect(await ink.evaluate(el=>getComputedStyle(el).filter)).toContain("drop-shadow");
    }
    await page.keyboard.press("Escape");
  }
});
test("date and weather emerge in depth once per saver opening on every face",async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,8,9,41,0));
  await page.goto(url);
  await page.waitForFunction(()=>!!window.clockLab);
  expect(await page.locator("#gallery").evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  const info=page.locator("dialog[open] [data-mha-depth]");
  for(const face of clockfaces){
    const result=await page.evaluate(async face=>{
      await window.clockLab.openReady(face);
      const groups=[...document.querySelectorAll("dialog[open] [data-mha-depth]")];
      return groups.map(el=>{
        const a=el.getAnimations()[0]!;
        a.pause();a.currentTime=0;
        const start=getComputedStyle(el);
        const initial={scale:new DOMMatrix(start.transform).a,opacity:Number(start.opacity),filter:start.filter};
        const delay=Number(a.effect!.getTiming().delay);
        a.currentTime=delay+475;
        const mid=getComputedStyle(el);
        const middle={scale:new DOMMatrix(mid.transform).a,opacity:Number(mid.opacity),blur:parseFloat(mid.filter.replace("blur(",""))};
        a.finish();
        return {kind:el.getAttribute("data-mha-depth"),initial,middle,delay,final:getComputedStyle(el).opacity};
      });
    },face);
    expect(result.map(r=>r.kind).sort()).toEqual(face==="stack"?["stack"]:["date","weather"]);
    for(const r of result){
      expect(r.initial.scale).toBeCloseTo(.65,3);
      expect(r.initial.opacity).toBe(0);
      expect(r.initial.filter).toBe("blur(2.5px)");
      expect(r.middle.scale).toBeGreaterThan(.65);
      expect(r.middle.scale).toBeLessThan(1);
      expect(r.middle.opacity).toBeGreaterThan(0);
      expect(r.middle.opacity).toBeLessThan(1);
      expect(r.middle.blur).toBeLessThan(2.5);
      expect(r.final).toBe("1");
      expect(r.delay).toBe(r.kind==="weather"?250:100);
    }
    await page.keyboard.press("Escape");
  }
  await page.evaluate(()=>window.clockLab.openReady("liquid-glass"));
  await expect.poll(()=>info.evaluateAll(els=>els.every(el=>el.getAnimations().length===0))).toBe(true);
  await page.evaluate(()=>window.clockLab.weather("sunny",14,"°C"));
  await expect(page.locator("dialog[open] [data-mha-clock-weather=sunny]")).toContainText("14 °C");
  expect(await info.evaluateAll(els=>els.every(el=>el.getAnimations().length===0))).toBe(true);
  await page.evaluate(()=>window.clockLab.weather("unavailable",0,"°C"));
  await expect(info).toHaveCount(1);
  await page.evaluate(()=>window.clockLab.weather("snowy",-8,"°C"));
  await expect(info).toHaveCount(2);
  expect(await info.evaluateAll(els=>els.every(el=>el.getAnimations().length===0))).toBe(true);
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.clockLab.openReady("stack",{"screensaver.clockAnimated":false}));
  await expect(info).toHaveCount(1);
  expect(await info.evaluateAll(els=>els.every(el=>el.getAnimations().length===0))).toBe(true);
  await page.keyboard.press("Escape");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>window.clockLab.openReady("classic"));
  await expect(info).toHaveCount(2);
  expect(await info.evaluateAll(els=>els.every(el=>el.getAnimations().length===0))).toBe(true);
  await page.keyboard.press("Escape");
});
