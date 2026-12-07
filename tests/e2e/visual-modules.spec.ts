import { expect, test } from "@playwright/test";
import { connect, login, type LabSocket } from "../lab/provision.mjs";
import type { Entries } from "../../frontend/src/registry";
import type { Snapshot } from "../../frontend/src/preferences";

test("More-info statistics aggregate the selected statistic without changing the dashboard chart", async ({ page }) => {
  const tokens=await login(),ws:LabSocket=await connect(tokens);
  const scope={owner:"personal",dashboard:""};
  const read=async()=> (await ws.call<Snapshot>({type:"mha_theme_park/get"})).documents.find(d=>d.owner===scope.owner&&d.dashboard===scope.dashboard);
  const old=await read();
  const write=async(entries:Entries)=>ws.call({type:"mha_theme_park/put",...scope,revision:(await read())?.revision??0,entries});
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
    await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.map((s:any)=>s.type))).toEqual(["bar"]);
    await expect(label).toHaveText(/4\s(heures|hours)/);
    await expect(nativeLabel).toBeHidden();
    for(const [style,method,expected] of [["vertical-bars","mean-values",11.5],["vertical-bars","minimum",8],["vertical-bars","maximum",16],["horizontal-bars","mean-values",11.5]] as const){
      await write(settings(style,method));
      await expect.poll(()=>chart.evaluate((e:any)=>e.chart?.getOption()?.series?.[0]?.name)).toBe(({ "mean-values":"Moyenne",minimum:"Minimum",maximum:"Maximum"})[method]);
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
    await write({"charts.style":{value:"native",apply:"frontend"}});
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
  const scope = { owner: "personal", dashboard: "" };
  const read = async () => (await ws.call<Snapshot>({ type: "mha_theme_park/get" })).documents.find(d => d.owner === scope.owner && d.dashboard === scope.dashboard);
  const old = await read();
  const write = async (entries: Entries) => ws.call({ type: "mha_theme_park/put", ...scope, revision: (await read())?.revision ?? 0, entries });
  const settings = (values: Record<string, string | boolean>): Entries => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value, apply: "frontend" }]));
  try {
    await page.addInitScript(auth => { if (!localStorage.getItem("hassTokens")) localStorage.setItem("hassTokens", JSON.stringify(auth)); }, tokens);
    await write({});
    const dashboards = await ws.call<{url_path: string}[]>({type:"lovelace/dashboards/list"});
    await page.goto(dashboards.some(d => d.url_path === "lab-main") ? "/lab-main/main" : "/lovelace/main");
    const chart = page.locator("state-history-chart-line ha-chart-base").first();
    const gauge = page.locator("ha-gauge").first();
    await expect(chart).toBeVisible();
    await expect(gauge).toBeVisible();
    const readChart = () => chart.evaluate(el => {
      const host = el as HTMLElement & { chart?: { getOption(): {series?: {type:string;areaStyle?:{opacity:number}}[];xAxis?:{type:string;splitLine?:{show:boolean}}[];yAxis?:{type:string}[]} } };
      const options = host.chart?.getOption();
      return {type:options?.series?.[0]?.type, fill:options?.series?.[0]?.areaStyle?.opacity, x:options?.xAxis?.[0]?.type, y:options?.yAxis?.[0]?.type, grid:options?.xAxis?.[0]?.splitLine?.show, hooked:Object.hasOwn(host,"_getSeries")};
    });
    for (const [chartStyle, gaugeStyle, expected] of [
      ["filled","graduated","line"],
      ["vertical-bars","vertical-slider","bar"],
      ["horizontal-bars","horizontal-slider","bar"],
      ["native","native","line"],
    ] as const) {
      await write(settings({"charts.style":chartStyle,"gauges.style":gaugeStyle,"charts.grid":false}));
      await expect.poll(readChart).toMatchObject({type:expected,grid:false,...(chartStyle==="horizontal-bars"?{x:"value",y:"time"}:{x:"time",y:"value"}),...(chartStyle==="filled"?{fill:.24}:{})});
      await expect(gauge.locator("svg.gauge")).toHaveCSS("display",gaugeStyle==="native"?"inline":"none");
      if(gaugeStyle!=="native") await expect(gauge.locator(".mha-gauge")).toBeVisible();
    }
    await write(settings({"charts.style":"filled","gauges.style":"graduated"}));
    await ws.call({type:"call_service",domain:"input_number",service:"set_value",service_data:{value:31},target:{entity_id:"input_number.lab_temperature"}});
    await expect(gauge.locator(".mha-gauge")).toContainText("31");
    await write(settings({"charts.style":"filled","gauges.style":"graduated","module.charts.suspended":true,"module.gauges.suspended":true}));
    await expect.poll(readChart).toMatchObject({type:"line",hooked:false});
    await expect(gauge.locator(".mha-gauge")).toHaveCount(0);
    await expect(gauge.locator("svg.gauge")).toBeVisible();
    await page.goto("/mha-theme-park");
    await page.locator('[data-mha-page="charts"]').click();
    await expect(page.locator(".visual-catalog .preset-name")).toHaveText(["Natif","Plein","Barres verticales","Barres horizontales"]);
    await page.getByRole("button",{name:"Retour à MHA Theme Park",exact:true}).click();
    await page.locator('[data-mha-page="gauges"]').click();
    await expect(page.locator(".visual-catalog .preset-name")).toHaveText(["Natif","Graduée","Slider vertical","Slider horizontal"]);
    const demo=page.locator("#demo-gauge").getByRole("slider");
    await demo.press("End");
    for(let i=0;i<12;i++)await demo.press("ArrowLeft");
    await expect(page.locator(".visual-live")).toContainText("88%");
  } finally {
    await ws.call({type:"call_service",domain:"input_number",service:"set_value",service_data:{value:21},target:{entity_id:"input_number.lab_temperature"}});
    await write(old?.entries ?? {});
    ws.close();
  }
});
