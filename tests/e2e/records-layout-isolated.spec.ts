import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/records-layout.html";});
test.afterAll(async()=>{await server?.close();});
for(const type of ["history","logbook"]){
 test(type+" keeps sources and toolbar fixed inside the available frame",async({page})=>{
  await page.goto(url);await page.waitForFunction(()=>!!(window as any).recordsLab);
  for(const frame of [true,false]){
   await page.evaluate(([type,frame])=>(window as any).recordsLab.mount(type,frame),[type,frame]);
   for(const height of [840,560,980]){
    await page.setViewportSize({width:1280,height});
    const pane=page.locator("ha-filter-pane"),toolbar=page.locator(".toolbar"),outer=page.locator(".top-app-bar-fixed-adjust");
    const scroller=page.locator(type==="history"?".results":"lit-virtualizer");
    const outerBox=await outer.boundingBox(),paneBox=await pane.boundingBox(),toolbarBox=await toolbar.boundingBox();
    const columnBox=await page.locator(".content-column").boundingBox();
    expect(paneBox!.x).toBeGreaterThan(columnBox!.x+columnBox!.width);
    expect(paneBox!.y).toBeGreaterThanOrEqual(outerBox!.y);
    expect(outerBox!.y+outerBox!.height-(paneBox!.y+paneBox!.height)).toBeCloseTo(14,0);
    expect(await outer.evaluate(e=>e.scrollHeight-e.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBeLessThanOrEqual(1);
    await scroller.evaluate(e=>e.scrollTop=1000);
    expect(await scroller.evaluate(e=>e.scrollTop)).toBeGreaterThan(100);
    expect(await outer.evaluate(e=>e.scrollTop)).toBe(0);
    expect(await pane.boundingBox()).toEqual(paneBox);
    expect(await toolbar.boundingBox()).toEqual(toolbarBox);
    // Scroll all non-scrollable ancestors explicitly, including the host.
    for(const selector of ["ha-panel-"+type,"ha-top-app-bar-fixed",".top-app-bar-fixed-adjust",".content-column"]){
      const container=page.locator(selector).first();
      await expect(container).toHaveCSS("overflow-y","clip");
      await container.evaluate(e=>e.scrollTop=1000);
      expect(await container.evaluate(e=>e.scrollTop)).toBe(0);
    }
    await pane.hover();
    await page.mouse.wheel(0,600);
    await page.waitForTimeout(100);
    expect(await page.evaluate(()=>window.scrollY)).toBe(0);
    expect(await pane.boundingBox()).toEqual(paneBox);
    expect(await toolbar.boundingBox()).toEqual(toolbarBox);
    await scroller.evaluate(e=>e.scrollTop=e.scrollHeight);
    await scroller.hover();
    await page.mouse.wheel(0,600);
    await page.waitForTimeout(100);
    expect(await page.evaluate(()=>window.scrollY)).toBe(0);
    expect(await pane.boundingBox()).toEqual(paneBox);
    await page.locator("#filters").evaluate(e=>e.style.height="1800px");
    const filters=pane.locator(".content");
    await filters.evaluate(e=>e.scrollTop=500);
    expect(await filters.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
    expect(await pane.boundingBox()).toEqual(paneBox);
   }
  }
  await page.setViewportSize({width:390,height:660});
  await page.evaluate(type=>(window as any).recordsLab.mount(type,false,true),type);
  await expect(page.locator("ha-filter-pane")).toHaveCSS("display","contents");
  await expect(page.locator("ha-filter-pane")).toHaveCSS("order","0");
  expect(await page.locator(".top-app-bar-fixed-adjust").evaluate(e=>e.scrollHeight-e.clientHeight)).toBeLessThanOrEqual(1);
  await page.evaluate(type=>(window as any).recordsLab.mount(type,false,false,false),type);
  await expect(page.locator(".top-app-bar-fixed-adjust")).toHaveCSS("overflow-y","auto");
  await expect(page.locator("ha-filter-pane")).toHaveCSS("order","0");
 });
}

for(const type of ["history","logbook"])test(type+" uses the native action slot, preserves range binding and restores mobile layout",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).recordsLab);
 await page.setViewportSize({width:1280,height:800});
 await page.evaluate(type=>(window as any).recordsLab.mount(type,true,false,true,true),type);
 const picker=page.locator("ha-date-range-nav"),bar=page.locator("ha-top-app-bar-fixed"),toolbar=page.locator(".toolbar");
 await expect(toolbar).toHaveAttribute("slot","actionItems");
 await expect(page.locator(".content-column > .toolbar")).toHaveCount(0);
 await expect(bar.locator(":scope > .toolbar > ha-date-range-nav")).toHaveCount(1);
 await picker.evaluate(e=>e.setAttribute("data-test-identity","original"));
 const menu=bar.locator("ha-dropdown"),p=await picker.boundingBox(),m=await menu.boundingBox();
 expect(p!.x+p!.width).toBeLessThanOrEqual(m!.x);
 await picker.getByRole("button").click();
 await expect(picker.getByRole("button")).toHaveText("Period 2 – 5");
 await page.evaluate(()=> (window as any).recordsLab.update({start:7,end:10,loading:true}));
 await expect(picker.getByRole("button")).toHaveText("Period 7 – 10");
 await expect(picker.getByRole("button")).toBeDisabled();
 await page.evaluate(()=> (window as any).recordsLab.update({showSources:false,loading:false}));
 await expect(toolbar.locator("ha-filter-pane-chip")).toBeVisible();
 await expect(page.locator("ha-filter-pane")).toHaveCount(0);
 const closedWidth=(await page.locator(".content-column").boundingBox())!.width;
 await page.evaluate(()=> (window as any).recordsLab.update({showSources:true}));
 await expect(toolbar.locator("ha-filter-pane-chip[data-mha-sources-trigger]")).toHaveCount(1);
 const paneBox=(await page.locator("ha-filter-pane").boundingBox())!;
 const columnBox=(await page.locator(".content-column").boundingBox())!;
 expect(columnBox.width).toBeCloseTo(closedWidth,0);
 expect(paneBox.x).toBeGreaterThan(columnBox.x);
 expect(paneBox.x+paneBox.width).toBeLessThanOrEqual(columnBox.x+columnBox.width+1);
 await page.locator("#inside").click();
 await expect(page.locator("ha-filter-pane")).toBeVisible();
 await page.keyboard.press("Escape");
 await expect(page.locator("ha-filter-pane")).toHaveCount(0);
 await toolbar.locator("ha-filter-pane-chip").click();
 await expect(page.locator("ha-filter-pane[data-mha-sources-floating]")).toBeVisible();
 await page.mouse.click(columnBox.x+10,columnBox.y+20);
 await expect(page.locator("ha-filter-pane")).toHaveCount(0);
 await toolbar.locator("ha-filter-pane-chip").click();
 await expect(page.locator("ha-filter-pane[data-mha-sources-floating]")).toBeVisible();
 await toolbar.locator("ha-filter-pane-chip[data-mha-sources-trigger]").click();
 await expect(page.locator("ha-filter-pane")).toHaveCount(0);
 await toolbar.locator("ha-filter-pane-chip").click();
 await expect(page.locator("ha-filter-pane[data-mha-sources-floating]")).toBeVisible();
 await expect(picker).toHaveCount(1);
 await page.setViewportSize({width:390,height:660});
 await expect(toolbar.locator("ha-date-range-nav")).toBeVisible();
 await expect(toolbar).not.toHaveAttribute("slot","actionItems");
 await expect(page.locator("ha-filter-pane[data-mha-sources-floating]")).toHaveCount(0);
 await expect(picker).toHaveAttribute("data-test-identity","original");
 await page.setViewportSize({width:1280,height:800});
 await expect(toolbar).toHaveAttribute("slot","actionItems");
 await page.evaluate(()=> (window as any).recordsLab.disable());
 await expect(toolbar.locator("ha-date-range-nav")).toBeVisible();
 await expect(picker).toHaveCount(1);
 await expect(picker).toHaveAttribute("data-test-identity","original");
 await expect(page.locator("[data-mha-sources-floating],[data-mha-sources-trigger]")).toHaveCount(0);
});

test("records page styling preserves native title typography",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).recordsLab);
 for(const type of ["history","logbook"]){
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:840});
   await page.evaluate(([type,width])=>(window as any).recordsLab.mount(type,false,Number(width)<500,false),[type,width]);
   const title=page.locator('ha-panel-'+type+' [slot="title"]');
   const typography=()=>title.evaluate(e=>{const s=getComputedStyle(e);return {weight:s.fontWeight,spacing:s.letterSpacing,size:s.fontSize};});
   await expect(title).toBeVisible();
   const native=await typography();
   await page.evaluate(([type,width])=>(window as any).recordsLab.mount(type,false,Number(width)<500,true),[type,width]);
   await expect.poll(typography).toEqual(native);
  }
 }
});
