import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/visual-inheritance.html";});
test.afterAll(async()=>{await server?.close();});
test("palette tokens and original chart inheritance survive changing styles and reset",async({page})=>{
  await page.goto(url);
  const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).visualLab.apply(v),values);
  const observed=()=>page.evaluate(()=>(window as any).visualLab.observed());
  const current=()=>page.evaluate(()=>(window as any).visualLab.current());
  await expect(page.locator(".icon")).toHaveCSS("color","rgb(68, 115, 158)");
  await apply({"charts.grid":false});
  await expect.poll(async()=>(await current()).xAxis.splitLine.show).toBe(false);
  expect((await current()).series[0].lineStyle.color).toBe("#456789");
  expect(await observed()).toMatchObject({"charts.grid":"Variable","charts.color":"#456789","charts.lineWidth":"2.5","charts.smooth":"Oui","charts.points":"Non","charts.fill":"20"});
  await apply({"palette.primary":"#865957","palette.accent":"#a67b6e","charts.style":"vertical-bars","charts.smooth":false,"charts.lineWidth":4});
  await expect(page.locator(".icon")).toHaveCSS("color","rgb(134, 89, 87)");
  await expect(page.locator(".alarm")).toHaveCSS("color","rgb(255, 0, 0)");
  await expect.poll(async()=>(await current()).series[0].type).toBe("bar");
  expect((await current()).series[0].color).toBe("#a67b6e");
  expect(await observed()).toMatchObject({"charts.lineWidth":"2.5","charts.smooth":"Oui","charts.fill":"20"});
  await apply({"palette.primary":"#007970","palette.accent":"#008a88","charts.style":"native"});
  await expect(page.locator(".icon")).toHaveCSS("color","rgb(0, 121, 112)");
  await expect.poll(async()=>(await current()).series[0].lineStyle.color).toBe("#008a88");
  await page.evaluate(()=> (window as any).visualLab.multi());
  expect((await current()).series[1].color).toBe("#ca8833");
  await apply({});
  await expect(page.locator(".icon")).toHaveCSS("color","rgb(68, 115, 158)");
  await expect.poll(async()=>(await current()).series[0].lineStyle.color).toBe("#456789");
  expect(await page.evaluate(()=>(window as any).visualLab.source()[0].type)).toBe("line");
});

test("more-info stroke and fill update across palettes, including during native setup",async({page})=>{
  await page.goto(url);
  const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).visualLab.apply(v),values);
  const info=()=>page.evaluate(()=>(window as any).visualLab.info());
  const green={"palette.accent":"#28785a","palette.primary":"#30694c"};
  const rose={"palette.accent":"#ad4050","palette.primary":"#953448"};
  const filled={"charts.style":"filled","charts.barInterval":"120","charts.fill":35};
  await apply({...rose,...filled});
  await expect.poll(async()=>(await info()).series[0].lineStyle.color).toBe("#ad4050");
  expect((await info()).series).toHaveLength(1);
  expect((await info()).series[0].areaStyle).toEqual({color:"#ad4050",opacity:.35});
  await page.evaluate(()=> (window as any).visualLab.busy(true));
  await apply({...green,...filled});
  await page.evaluate(()=> (window as any).visualLab.busy(false));
  await expect.poll(async()=>(await info()).series[0].lineStyle.color).toBe("#28785a");
  expect((await info()).series[0].areaStyle.color).toBe("#28785a");
  await apply({...green,...filled,"charts.color":"#842233"});
  await expect.poll(async()=>(await info()).series[0].areaStyle.color).toBe("#842233");
  await apply({...green,...filled});
  await expect.poll(async()=>(await info()).series[0].areaStyle.color).toBe("#28785a");
  await apply({...green,"charts.barInterval":"none"});
  await expect.poll(async()=>(await info()).series.length).toBe(3);
  const band=(await info()).series;
  expect(band[0].lineStyle.color).toBe("#28785a00");
  expect(band[1].lineStyle.color).toBe("#28785a");
  expect(band[2].areaStyle.color).toBe("#28785a3f");
});


test("point toggle renders native history and aggregated statistics symbols without touching tooltips",async({page})=>{
  await page.goto(url);
  const apply=(values:Record<string,unknown>)=>page.evaluate(v=>(window as any).visualLab.apply(v),values);
  const info=()=>page.evaluate(()=>(window as any).visualLab.info());
  const current=()=>page.evaluate(()=>(window as any).visualLab.current());
  const tooltip=(await info()).tooltip;
  await apply({"charts.points":true,"charts.barInterval":"120","charts.style":"filled"});
  await expect.poll(async()=>(await info()).series[0].symbol).toBe("circle");
  expect((await info()).series[0]).toMatchObject({showSymbol:true,symbolSize:5,showAllSymbol:true});
  expect((await info()).series).toHaveLength(1);
  expect((await info()).tooltip).toEqual(tooltip);
  expect((await current()).series[0].symbolSize).toBe(5);
  await apply({"charts.points":false,"charts.barInterval":"120","charts.style":"filled"});
  await expect.poll(async()=>(await info()).series[0].symbol).toBe("none");
  expect((await info()).series[0].showSymbol).toBe(false);
  expect((await info()).tooltip).toEqual(tooltip);
  await apply({"charts.points":true,"charts.barInterval":"none"});
  await expect.poll(async()=>(await info()).series.map((s:any)=>s.symbol)).toEqual(["none","circle","none"]);
  await apply({});
  await expect.poll(async()=>(await info()).series.map((s:any)=>s.symbol)).toEqual(["none","none","none"]);
  expect((await current()).series[0]).toMatchObject({symbolSize:1,showSymbol:false});
});

test("ECharts renders visible five-pixel point markers and removes them when disabled",async({page})=>{
  // Optional integration check with the actual ECharts bundle from HA's
  // frontend checkout; the normal suite requires no ECharts dependency.
  const bundle=process.env.MHA_ECHARTS_SCRIPT;
  test.skip(!bundle,"Set MHA_ECHARTS_SCRIPT to HA's ECharts distribution");
  await page.goto(url);
  await page.addScriptTag({path:bundle!});
  const render=async(enabled:boolean)=>page.evaluate(async enabled=>{
    const lab=(window as any).visualLab;
    lab.apply({"charts.points":enabled,"charts.barInterval":"120","charts.style":"filled"});
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const options=lab.info();
    const element=document.createElement("div");
    element.style.cssText="width:400px;height:200px";
    document.body.append(element);
    const ec=(window as any).echarts.init(element,{line:{symbol:"circle",symbolSize:1}},{renderer:"svg"});
    try{
      ec.setOption({...options,animation:false});
      const data=ec.getModel().getSeriesByIndex(0).getData();
      const marker=data.getItemGraphicEl(1);
      const shape=marker?.getBoundingRect();
      return {symbol:ec.getOption().series[0].symbol,marker:!!marker,width:shape?.width??0};
    }finally{ec.dispose();element.remove();}
  },enabled);
  expect(await render(true)).toMatchObject({symbol:"circle",marker:true});
  expect((await render(true)).width).toBeGreaterThanOrEqual(4);
  expect(await render(false)).toEqual({symbol:"none",marker:false,width:0});
});

test("active module defaults are applied to actual chart options and removed when suspended",async({page})=>{
  await page.goto(url);
  const apply=(active:boolean)=>page.evaluate(active=>(window as any).visualLab.defaults(active),active);
  const current=()=>page.evaluate(()=>(window as any).visualLab.current());
  const info=()=>page.evaluate(()=>(window as any).visualLab.info());
  await apply(true);
  await expect.poll(async()=>(await current()).series[0].lineStyle.width).toBe(1.5);
  expect((await current()).series[0]).toMatchObject({symbol:"none",showSymbol:false,smooth:false,areaStyle:{opacity:0}});
  expect((await current()).xAxis).toMatchObject({splitLine:{show:true},axisLabel:{show:true}});
  expect((await current()).yAxis).toMatchObject({splitLine:{show:true},axisLabel:{show:true}});
  await expect.poll(async()=>(await info()).series.length).toBe(1);
  expect((await info()).tooltip.show).toBe(true);
  await apply(false);
  await expect.poll(async()=>(await current()).series[0].lineStyle.width).toBe(2.5);
  expect((await current()).series[0].smooth).toBe(true);
  await expect.poll(async()=>(await info()).series.length).toBe(3);
});
