import {PNG} from "pngjs";
import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/contextual-gauges.html";});
test.afterAll(async()=>{await server?.close();});
test("native gauge context, family renderers, card immersion, motion and restore",async({page})=>{
 await page.goto(url);
 await page.waitForFunction(()=>!!(window as any).gaugeLab);
 const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).gaugeLab.apply(v),values);
 const graphic=(id:string)=>page.locator("#"+id+" .mha-gauge");
 const layer=page.locator("#liquid .mha-liquid-card");
 const values={"gauges.style.temperature":"thermometer","gauges.style.liquid":"immersion","gauges.style.battery":"battery","gauges.style.humidity":"droplet","gauges.style.generic":"ring"};
 await apply(values);
 for(const [family,style] of Object.entries({temperature:"thermometer",liquid:"immersion",battery:"battery",humidity:"droplet",generic:"ring"})){
  await expect(graphic(family)).toHaveAttribute("data-gauge-family",family);
  await expect(graphic(family)).toHaveAttribute("data-gauge-style",style);
 }
 await expect(graphic("temperature")).toContainText("18,2");
 await expect(layer).toBeVisible();
 const card=page.locator("#liquid ha-card"),box=await card.boundingBox(),fill=await layer.boundingBox();
 expect(Math.abs(box!.width-fill!.width)).toBeLessThan(2);expect(Math.abs(box!.height-fill!.height)).toBeLessThan(2);
 // Pixel check: the actual card surface is colored, not merely an invisible
 // absolutely positioned SVG behind the card.
 const image=PNG.sync.read(await card.screenshot());
 const pixel=(x:number,y:number)=>Array.from(image.data.subarray((y*image.width+x)*4,(y*image.width+x)*4+3));
 const top=pixel(25,25),bottom=pixel(25,image.height-25);
 expect(bottom[0]!).toBeLessThan(top[0]!-15);
 await expect(layer).toHaveAttribute("data-mha-wave-active","");
 await expect(layer.locator(".mha-wave").first()).toHaveCSS("animation-play-state","running");
 await page.emulateMedia({reducedMotion:"reduce"});
 await expect(layer.locator(".mha-wave").first()).toHaveCSS("animation-name","none");
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.evaluate(()=> (window as any).gaugeLab.hide("liquid"));
 await expect(layer).not.toHaveAttribute("data-mha-wave-active","");
 await page.evaluate(()=> (window as any).gaugeLab.show("liquid"));
 await expect(layer).toHaveAttribute("data-mha-wave-active","");
 await card.click();expect(await page.evaluate(()=> (window as any).gaugeLab.clicks())).toBe(1);
 await layer.locator(".mha-water-level").evaluate(el=>el.setAttribute("data-persist-test","yes"));
 await page.evaluate(()=> (window as any).gaugeLab.level("liquid",20));
 await expect(layer.locator(".mha-water-level")).toHaveAttribute("data-persist-test","yes");
 await expect(layer.locator(".mha-water-level")).toHaveAttribute("style",/--mha-level-y: 100px/);
 await expect(graphic("liquid")).toContainText("20");
 await apply({...values,"gauges.exceptions":{"sensor.generic":"liquid"}});
 await expect(graphic("generic")).toHaveAttribute("data-gauge-family","liquid");
 await expect(page.locator("#generic .mha-liquid-card")).toHaveCount(1);
 await apply({"gauges.style":"vertical-slider"});
 await expect(graphic("temperature")).toHaveAttribute("data-gauge-style","vertical-slider");
 await expect(layer).toHaveCount(0);
 await apply({});
 await expect(page.locator(".mha-gauge")).toHaveCount(0);
 await expect(page.locator("#temperature svg.gauge")).toBeVisible();
});


test("graduated gauge uses the shared viewport and a readable central value without clipping",async({page})=>{
 await page.goto(url);
 await page.waitForFunction(()=>!!(window as any).gaugeLab);
 const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).gaugeLab.apply(v),values);
 const graphic=page.locator("#generic .mha-gauge");
 await apply({"gauges.style.generic":"graduated","gauges.minMax":true});
 await expect(graphic).toHaveAttribute("viewBox","0 0 200 125");
 await expect(graphic.locator("line")).toHaveCount(33);
 const geometry=await graphic.evaluate((svg:SVGSVGElement)=>{
   const lines=[...svg.querySelectorAll("line")];
   const box=svg.viewBox.baseVal;
   const width=Math.max(...lines.map(l=>l.x2.baseVal.value))-Math.min(...lines.map(l=>l.x2.baseVal.value));
   const fits=[...svg.querySelectorAll<SVGGraphicsElement>("line,text")].every(el=>{
     const b=el.getBBox(),pad=el.localName==="line"?Number(el.getAttribute("stroke-width"))/2:0;
     return b.x-pad>=box.x&&b.y-pad>=box.y&&b.x+b.width+pad<=box.width&&b.y+b.height+pad<=box.height;
   });
   return {ratio:width/box.width,fits,font:Number(svg.querySelector("text")?.getAttribute("font-size"))};
 });
 expect(geometry.ratio).toBeGreaterThan(.55);
 expect(geometry.fits).toBe(true);
 expect(geometry.font).toBeGreaterThanOrEqual(26);
 const card=page.locator("#generic ha-card");
 const title=card.locator(".title");
 const titleBox=await title.boundingBox(),gaugeBox=await graphic.boundingBox();
 expect(titleBox!.y).toBeGreaterThanOrEqual(gaugeBox!.y+gaugeBox!.height-1);
 const cardBox=await card.boundingBox();
 expect(gaugeBox!.y).toBeGreaterThanOrEqual(cardBox!.y);
 expect(titleBox!.y+titleBox!.height).toBeLessThanOrEqual(cardBox!.y+cardBox!.height);
 await apply({"gauges.style.generic":"ring"});
 await expect(graphic).toHaveAttribute("viewBox","0 0 200 125");
});

test("all contextual variants share the same fitted drawing slot in manually resized cards",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).gaugeLab);
 const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).gaugeLab.apply(v),values);
 const variants={temperature:["thermometer","capsule","digital"],liquid:["immersion","tank","droplet"],battery:["battery","ring"],humidity:["droplet","ring"],generic:["graduated","ring","vertical-slider","horizontal-slider"]};
 for(const [width,height] of [[220,220],[220,150],[160,135],[340,150],[340,300]]){
  await page.evaluate(([w,h])=>{const grid=document.querySelector<HTMLElement>(".grid")!;grid.style.gridTemplateColumns="repeat(3,"+w+"px)";for(const card of grid.querySelectorAll<HTMLElement>("hui-gauge-card"))card.style.height=h+"px";},[width,height]);
  for(let i=0;i<4;i++){
   const values=Object.fromEntries(Object.entries(variants).map(([family,kinds])=>["gauges.style."+family,kinds[i%kinds.length]]));
   await apply({...values,"gauges.minMax":true,"gauges.thickness":24});
   const geometry=await page.locator("hui-gauge-card").evaluateAll(cards=>cards.map(card=>{
    const root=card.shadowRoot!,host=root.querySelector("ha-gauge")!,svg=host.shadowRoot!.querySelector<SVGSVGElement>(".mha-gauge")!;
    const title=root.querySelector(".title")!,r=svg.getBoundingClientRect(),t=title.getBoundingClientRect(),b=card.getBoundingClientRect();
    const fit=Math.min(r.width/200,r.height/125);
    return {id:card.id,viewBox:svg.getAttribute("viewBox"),w:r.width,h:r.height,fit,inside:r.top>=b.top-1&&r.bottom<=t.top+1&&t.bottom<=b.bottom+1};
   }));
   expect(geometry.every(g=>g.viewBox==="0 0 200 125"&&g.inside&&g.fit>0)).toBe(true);
   for(const g of geometry){expect(g.w).toBeCloseTo(geometry[0]!.w,0);expect(g.h).toBeCloseTo(geometry[0]!.h,0);}
  }
 }
});
