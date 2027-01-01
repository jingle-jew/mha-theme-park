import { gaugesAvailable } from "../../frontend/src/modules/availability";
import { expect, test } from "@playwright/test";
import { connect, login, type LabSocket } from "../lab/provision.mjs";
import type { Entries } from "../../frontend/src/registry";
import {localLab} from "./local-preferences";

test("More-info statistics aggregate the selected statistic without changing the dashboard chart", async ({ page }) => {
  const tokens=await login(),ws:LabSocket=await connect(tokens);
  const {read,write}=await localLab(page,tokens,ws);
  const old=await read();
  const settings=(style:string,method:string):Entries=>Object.fromEntries(Object.entries({"charts.style":style,"charts.barInterval":"240","charts.barMethod":method,"charts.barSpacing":40}).map(([key,value])=>[key,{value,apply:"frontend"}]));
  try {
    await write(settings("vertical-bars","mean-values"));
    await page.addInitScript(auth=>{if(!localStorage.getItem("hassTokens"))localStorage.setItem("hassTokens",JSON.stringify(auth));},tokens);
    const dashboards=await ws.call<{url_path:string}[]>({type:"lovelace/dashboards/list"});
    await page.goto(dashboards.some(d=>d.url_path==="lab-main")?"/lab-main/main":"/lovelace/main");
    const dashboard=page.locator("state-history-chart-line ha-chart-base").first();
    await expect(dashboard).toBeVisible();
    await expect.poll(()=>dashboard.evaluate((e:any)=>e.chart?.getOption()?.series?.[0]?.type)).toBe("bar");
    await page.locator("home-assistant").evaluate(e=>e.dispatchEvent(new CustomEvent("hass-more-info",{bubbles:true,composed:true,detail:{entityId:"sensor.lab_temperature"}})));
    const chart=page.locator("ha-more-info-dialog statistics-chart ha-chart-base").first();
    const label=page.locator("ha-more-info-history [data-mha-aggregation]");
    const nativeLabel=page.locator("ha-more-info-history .header-secondary:not([data-mha-aggregation])");
    await expect(chart).toBeVisible();
    // A fresh Recorder may not have compiled a five-minute statistics bucket.
    // Keep HA's native series metadata and renderer, but supply the same
    // deterministic samples used by the calculation checks below.
    await expect.poll(()=>chart.evaluate((e:any)=>e.data?.map((s:any)=>s.id.split("-").at(-1)).sort())).toEqual(["max","mean","min"]);
    await chart.evaluate(async (e:any)=>{
      const start=Date.now()-86400000;
      const raw=Array.from({length:288},(_,i)=>[start+i*300000,10+i%4]);
      e.options={...e.options,xAxis:[{...e.options.xAxis[0],min:new Date(start),max:new Date(start+86400000)},e.options.xAxis[1]]};
      e.data=e.data.map((s:any)=>({...s,data:raw.map(([t,v])=>s.id.endsWith("-min")?[t,v!-2]:s.id.endsWith("-max")?[t,5,v!+3]:[t,v])}));
      await e.updateComplete;
      await e._setupChart();
    });
    await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.map((s:any)=>s.type))).toEqual(["bar"]);
    await expect(label).toHaveText(/4\s(heures|hours)/);
    await expect(nativeLabel).toBeHidden();
    for(const [style,method,expected] of [["vertical-bars","mean-values",11.5],["vertical-bars","minimum",8],["vertical-bars","maximum",16],["horizontal-bars","mean-values",11.5],["native","minimum",8],["filled","maximum",16]] as const){
      await write(settings(style,method));
      await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.[0]?.name)).toBe(({ "mean-values":"Moyenne",minimum:"Minimum",maximum:"Maximum"})[method]);
      await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.[0]?.type)).toBe(style==="native"||style==="filled"?"line":"bar");
      await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.xAxis?.[0]?.type)).toBe(style==="horizontal-bars"?"value":"time");
      const result=await chart.evaluate((e:any)=>{
        const source=e.data,options=e.options;
        try {
          const start=Date.now()-86400000;
          const raw=Array.from({length:288},(_,i)=>[start+i*300000,10+i%4]);
          e.options={...options,xAxis:[{...options.xAxis[0],min:new Date(start),max:new Date(start+86400000)},options.xAxis[1]]};
          e.data=source.map((s:any)=>({...s,data:raw.map(([t,v])=>s.id.endsWith("-min")?[t,v!-2]:s.id.endsWith("-max")?[t,5,v!+3]:[t,v])}));
          const series=e._getSeries();
          e.chart.setOption({...e._createOptions(),series},true);
          const rendered=e.chart.getOption().series;
          return {raw:e.data.map((s:any)=>s.data.length),count:rendered[0].data.length,first:rendered[0].data[0][1],series:rendered.length};
        } finally {e.data=source;e.options=options;}
      });
      expect(result).toEqual({raw:[288,288,288],count:6,first:expected,series:1});
    }
    await write({...settings("vertical-bars","mean-values"),"charts.barInterval":{value:"60",apply:"frontend"}});
    await expect(label).toHaveText(/1\s(heure|hour)/);
    await write({...settings("vertical-bars","mean-values"),"charts.barInterval":{value:"auto",apply:"frontend"}});
    await expect(label).toBeVisible();
    await expect(nativeLabel).toBeHidden();
    await write({...settings("filled","maximum"),"charts.barInterval":{value:"none",apply:"frontend"}});
    await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.map((s:any)=>s.type))).toEqual(["line","line","line"]);
    await expect(label).toHaveCount(0);
    // The active module derives automatic aggregation even in Native style.
    await write({"charts.style":{value:"native",apply:"frontend"}});
    await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.map((s:any)=>s.type))).toEqual(["line"]);
    await expect(label).toBeVisible();
    await write({"charts.style":{value:"native",apply:"frontend"},"charts.barInterval":{value:"none",apply:"frontend"}});
    await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.map((s:any)=>s.type))).toEqual(["line","line","line"]);
    await expect(label).toHaveCount(0);
    await expect(nativeLabel).toBeVisible();
    await write(settings("vertical-bars","mean-values"));
    await expect(label).toHaveText(/4\s(heures|hours)/);
    await write({...settings("vertical-bars","mean-values"),"module.charts.suspended":{value:true,apply:"frontend"}});
    await expect(label).toHaveCount(0);
    await expect(nativeLabel).toBeVisible();
  } finally {await write(old?.entries??{});ws.close();}
});

test("native visual variants, live values and suspension", async ({ page }) => {
  const tokens = await login();
  const ws: LabSocket = await connect(tokens);
  const {read,write}=await localLab(page,tokens,ws);
  const old=await read();
  const settings = (values: Record<string, string | boolean>): Entries => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value, apply: "frontend" }]));
  try {
    await page.addInitScript(auth => { if (!localStorage.getItem("hassTokens")) localStorage.setItem("hassTokens", JSON.stringify(auth)); }, tokens);
    await write({});
    const dashboards = await ws.call<{url_path: string}[]>({type:"lovelace/dashboards/list"});
    const dashboardPath= dashboards.some(d => d.url_path === "lab-main") ? "/lab-main" : "/lovelace";
    await page.goto(dashboardPath+"/main");
    const chart = page.locator("state-history-chart-line ha-chart-base").first();
    const gauge = page.locator("ha-gauge").first();
    await expect(chart).toBeVisible();
    await expect(gauge).toBeVisible();
    const nativeDisplay=await gauge.locator("svg.gauge").evaluate(e=>getComputedStyle(e).display);
    await write(settings({"gauges.style":"auto-horizontal"}));
    if(gaugesAvailable){
      await expect(gauge.locator(".mha-gauge")).toHaveAttribute("data-gauge-style","thermometer");
      await page.goto(dashboardPath+"/sensors");
      await expect(gauge.locator(".mha-gauge")).toHaveAttribute("data-gauge-style","linear");
      await write(settings({"gauges.style":"auto-circular"}));
      await expect(gauge.locator(".mha-gauge")).toHaveAttribute("data-gauge-style","graduated");
      await page.goto(dashboardPath+"/main");
      await expect(chart).toBeVisible();
    }else await expect(gauge.locator(".mha-gauge")).toHaveCount(0);
    const readChart = () => chart.evaluate(el => {
      const host = el as HTMLElement & { chart?: { getOption(): {series?: {type:string;areaStyle?:{opacity:number}}[];xAxis?:{type:string;splitLine?:{show:boolean}}[];yAxis?:{type:string}[]} } };
      const options = host.chart?.getOption();
      return {type:options?.series?.[0]?.type, fill:options?.series?.[0]?.areaStyle?.opacity, x:options?.xAxis?.[0]?.type, y:options?.yAxis?.[0]?.type, grid:options?.xAxis?.[0]?.splitLine?.show, hooked:Object.hasOwn(host,"_getSeries")};
    });
    for (const [chartStyle, gaugeStyle, expected] of [
      ["filled","graduated","line"],
      ["vertical-bars","auto-circular","bar"],
      ["horizontal-bars","auto-horizontal","bar"],
      ["native","native","line"],
    ] as const) {
      await write(settings({"charts.style":chartStyle,"gauges.style":gaugeStyle,"charts.grid":false}));
      await expect.poll(readChart).toMatchObject({type:expected,grid:false,...(chartStyle==="horizontal-bars"?{x:"value",y:"time"}:{x:"time",y:"value"}),...(chartStyle==="filled"?{fill:.24}:{})});
      if(!gaugesAvailable||gaugeStyle==="native"){
        await expect(gauge.locator("svg.gauge")).toBeVisible();
        await expect(gauge.locator(".mha-gauge")).toHaveCount(0);
      }else{
        await expect(gauge.locator("svg.gauge")).toHaveCSS("display","none");
        await expect(gauge.locator(".mha-gauge")).toBeVisible();
      }
    }
    await write(settings({"charts.style":"filled","gauges.style":"graduated"}));
    await ws.call({type:"call_service",domain:"input_number",service:"set_value",service_data:{value:31},target:{entity_id:"input_number.lab_temperature"}});
    if(gaugesAvailable) await expect(gauge.locator(".mha-gauge")).toContainText("31");
    else {
      await expect(gauge.locator(".mha-gauge")).toHaveCount(0);
      await expect(gauge.locator("svg.gauge")).toBeVisible();
      expect((await read()).entries["gauges.style"]?.value).toBe("graduated");
    }
    await write(settings({"charts.style":"filled","gauges.style":"graduated","module.charts.suspended":true,"module.gauges.suspended":true}));
    await expect.poll(readChart).toMatchObject({type:"line",hooked:false});
    await expect(gauge.locator(".mha-gauge")).toHaveCount(0);
    await expect(gauge.locator("svg.gauge")).toBeVisible();
    await expect(gauge.locator("svg.gauge")).toHaveCSS("display",nativeDisplay);
    await page.goto("/mha-theme-park");
    await page.locator('[data-mha-page="charts"]').click();
    await page.locator("#module-suspension").click();
    await expect(page.locator(".visual-catalog .preset-name")).toHaveText(["Natif","Rempli","Barres verticales","Barres horizontales"]);
    await page.getByRole("button",{name:"Retour à Theme Park",exact:true}).click();
    if(gaugesAvailable){
    await page.locator('[data-mha-page="gauges"]').click();
    await page.locator("#module-suspension").click();
    await expect(page.locator(".visual-catalog .preset-name")).toHaveText(["Natif","Thermomètre"]);
    await page.locator('ha-select[id="gauge-family"]').evaluate(e=>e.dispatchEvent(new CustomEvent("selected",{detail:{value:"generic"},bubbles:true,composed:true})));
    await expect(page.locator(".visual-catalog .preset-name")).toHaveText(["Natif","Circulaire graduée","Horizontale graduée"]);
    const demo=page.locator("#demo-gauge").getByRole("slider");
    await demo.press("End");
    for(let i=0;i<12;i++)await demo.press("ArrowLeft");
    await expect(page.locator(".visual-live")).toContainText(/88\s*%/);
    const preview=page.locator('[data-preview="gauges"]');
    const exceptions=page.locator(".module-section").filter({has:page.locator(".gauge-exceptions")});
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:840});
      await expect(preview).toBeVisible();
      await expect(exceptions).toBeVisible();
      const sections=page.locator('.settings-subsection');
      await expect(sections).toHaveCount(2);
      await expect(sections.first()).toHaveAttribute("data-section","section.appearance");
      await expect(sections.last()).toHaveAttribute("data-section","section.colors");
      await expect.poll(async()=>{
        const colors=await sections.last().boundingBox(),next=await exceptions.boundingBox();
        return !!colors && !!next && next.y>=colors.y+colors.height;
      }).toBe(true);
      await expect(page.locator(".settings-column > .module-section").last().locator(".gauge-exceptions")).toHaveCount(1);
    }
    }else{
      await expect(page.locator('[data-mha-page="gauges"]')).toHaveCount(0);
    }
  } finally {
    await ws.call({type:"call_service",domain:"input_number",service:"set_value",service_data:{value:21},target:{entity_id:"input_number.lab_temperature"}});
    await write(old?.entries ?? {});
    ws.close();
  }
});

test("curve aggregation and smoothing update native chart and editor independently",async({page})=>{
  const tokens=await login(),ws:LabSocket=await connect(tokens);
  const {read,write:writeEntries}=await localLab(page,tokens,ws);
  const old=await read();
  const write=async(values:Record<string,string|boolean>)=>writeEntries(Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value,apply:"frontend"}])));
  try{
    await write({"charts.style":"filled","charts.smooth":false});
    await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
    await page.goto("/lab-main/main");
    const chart=page.locator("state-history-chart-line ha-chart-base").first();
    await expect(chart).toBeVisible();
    const rendered=()=>chart.evaluate((el:any)=>{const s=el.chart?.getOption()?.series?.[0];return {type:s?.type,smooth:s?.smooth,step:s?.step};});
    for(const style of ["native","filled"]){
      for(const smooth of [true,false,true]){
        await write({"charts.style":style,"charts.smooth":smooth});
        await expect.poll(rendered).toEqual({type:"line",smooth,step:false});
      }
      await write({"charts.style":style,"charts.barInterval":"240","charts.barMethod":"maximum","charts.smooth":true});
      await expect.poll(rendered).toEqual({type:"line",smooth:true,step:false});
      const result=await chart.evaluate((e:any)=>{
        const source=e.data,options=e.options;
        try{
          const start=Date.now()-86400000;
          const data=Array.from({length:288},(_,i)=>[start+i*300000,10+i%4]);
          e.options={...options,xAxis:[{type:"time",min:new Date(start),max:new Date(start+86400000)}]};
          e.data=[{...source[0],data,type:"line"}];
          const series=e._getSeries();
          return {count:series[0].data.length,first:series[0].data[0][1],raw:e.data[0].data.length};
        }finally{e.data=source;e.options=options;}
      });
      expect(result).toEqual({count:6,first:13,raw:288});
    }
    await page.goto("/mha-theme-park/charts");
    const editor=page.locator("mha-theme-park-editor"),field=(key:string)=>editor.locator(`[data-setting="${key}"]`);
    for(const style of ["native","filled","vertical-bars","horizontal-bars"]){
      await write({"charts.style":style,"charts.barInterval":"240","charts.barMethod":"maximum","charts.smooth":true});
      const bars=style.endsWith("bars");
      await expect(field("charts.barInterval")).toBeVisible();
      await expect(field("charts.barMethod")).toBeVisible();
      for(const key of ["smooth","points","lineWidth","fill"])await expect(field("charts."+key)).toHaveCount(bars?0:1);
      await expect(field("charts.barSpacing")).toHaveCount(bars?1:0);
      await expect(editor.locator(".visual-live")).toContainText(bars?"6 barres":"6 points");
    }
    await write({"charts.style":"filled","charts.smooth":true});
    const trace=editor.locator('.visual-live svg path[fill="none"]');
    await expect(trace).toHaveAttribute("d",/ C /);
    await field("charts.smooth").locator("ha-switch").click();
    await expect(trace).toHaveAttribute("d",/L/);
    await expect(trace).not.toHaveAttribute("d",/ C /);
  }finally{await writeEntries(old?.entries??{});ws.close();}
});

test("native observations and unknown settings never materialize overrides on module activation",async({page})=>{
  const tokens=await login(),ws:LabSocket=await connect(tokens);
  const {read,write}=await localLab(page,tokens,ws);
  const old=await read();
  const editor=page.locator("mha-theme-park-editor"),field=(key:string)=>editor.locator(`[data-setting="${key}"]`);
  const navigate=async(path:string)=>page.evaluate(path=>{history.pushState(null,"",path);window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:false}}));},path);
  try{
    await write({});
    await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
    await page.goto("/mha-theme-park/charts");
    await expect(editor.locator("#module-suspension")).toBeVisible();
    await expect(field("charts.grid")).toHaveCount(0);
    await expect(editor.locator(".visual-catalog")).toHaveCount(0);
    await editor.locator("#module-suspension").click();
    await expect(field("charts.grid")).toHaveAttribute("data-inheritance","inherited");
    await expect.poll(()=>field("charts.grid").locator("ha-switch").evaluate((el:any)=>el.checked)).toBe(true);
    await expect(editor.locator(".visual-catalog [data-selected=true]")).toContainText("Natif");
    await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
    await navigate("/lab-main/main");
    const chart=page.locator("state-history-chart-line ha-chart-base").first();
    await expect(chart).toBeVisible();
    await expect.poll(()=>chart.evaluate((el:any)=>el.chart?.getOption()?.series?.[0]?.lineStyle?.width)).toBe(1.5);
    await page.waitForTimeout(4500);
    await navigate("/mha-theme-park/charts");
    await expect(editor).toBeVisible();
    await expect(editor.locator("#preview-dashboard")).toHaveCount(0);
    await expect(field("charts.axisX")).toHaveAttribute("data-inheritance","inherited");
    await expect.poll(()=>field("charts.axisX").locator("ha-switch").evaluate((el:any)=>el.checked)).toBe(true);
    await expect(field("charts.lineWidth").locator("output")).toHaveText("1.5");
    await expect(field("charts.fill").locator("output")).toHaveText("0 %");
    await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
    await navigate("/mha-theme-park/gauges");
    if(gaugesAvailable){
    await expect(editor.locator("#preview-dashboard")).toHaveCount(0);
    await expect(field("gauges.thickness")).toHaveCount(0);
    await editor.locator("#module-suspension").click();
    await expect(field("gauges.thickness").locator("output")).toHaveText("12");
    await expect.poll(()=>field("gauges.thresholdColors").locator("ha-switch").evaluate((el:any)=>el.checked)).toBe(true);
    await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"},"module.gauges.suspended":{value:false,apply:"frontend"}});
    }else{
      await expect(editor.getByRole("heading",{name:"Theme Park",exact:true,level:1})).toBeVisible();
      await expect(field("gauges.thickness")).toHaveCount(0);
    }
  }finally{await write(old?.entries??{});ws.close();}
});
