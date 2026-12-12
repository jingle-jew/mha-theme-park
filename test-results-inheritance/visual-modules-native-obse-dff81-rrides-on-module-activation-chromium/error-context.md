# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: visual-modules.spec.ts >> native observations and unknown settings never materialize overrides on module activation
- Location: tests/e2e/visual-modules.spec.ts:179:1

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator:  locator('mha-theme-park-editor').locator('[data-setting="charts.lineWidth"]').locator('output')
Expected: "1.5"
Received: "—"
Timeout:  12000ms

Call log:
  - Expect "toHaveText" with timeout 12000ms
  - waiting for locator('mha-theme-park-editor').locator('[data-setting="charts.lineWidth"]').locator('output')
    28 × locator resolved to <output>…</output>
       - unexpected value "—"

```

```yaml
- status: —
```

# Test source

```ts
  115 |     const demo=page.locator("#demo-gauge").getByRole("slider");
  116 |     await demo.press("End");
  117 |     for(let i=0;i<12;i++)await demo.press("ArrowLeft");
  118 |     await expect(page.locator(".visual-live")).toContainText("88%");
  119 |   } finally {
  120 |     await ws.call({type:"call_service",domain:"input_number",service:"set_value",service_data:{value:21},target:{entity_id:"input_number.lab_temperature"}});
  121 |     await write(old?.entries ?? {});
  122 |     ws.close();
  123 |   }
  124 | });
  125 | 
  126 | test("curve aggregation and smoothing update native chart and editor independently",async({page})=>{
  127 |   const tokens=await login(),ws:LabSocket=await connect(tokens);
  128 |   const scope={owner:"personal",dashboard:""};
  129 |   const read=async()=> (await ws.call<Snapshot>({type:"mha_theme_park/get"})).documents.find(d=>d.owner===scope.owner&&d.dashboard===scope.dashboard);
  130 |   const old=await read();
  131 |   const write=async(values:Record<string,string|boolean>)=>ws.call({type:"mha_theme_park/put",...scope,revision:(await read())?.revision??0,entries:Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value,apply:"frontend"}]))});
  132 |   try{
  133 |     await write({"charts.style":"filled","charts.smooth":false});
  134 |     await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
  135 |     await page.goto("/lab-main/main");
  136 |     const chart=page.locator("state-history-chart-line ha-chart-base").first();
  137 |     await expect(chart).toBeVisible();
  138 |     const rendered=()=>chart.evaluate((el:any)=>{const s=el.chart?.getOption()?.series?.[0];return {type:s?.type,smooth:s?.smooth,step:s?.step};});
  139 |     for(const style of ["native","filled"]){
  140 |       for(const smooth of [true,false,true]){
  141 |         await write({"charts.style":style,"charts.smooth":smooth});
  142 |         await expect.poll(rendered).toEqual({type:"line",smooth,step:false});
  143 |       }
  144 |       await write({"charts.style":style,"charts.barInterval":"240","charts.barMethod":"maximum","charts.smooth":true});
  145 |       await expect.poll(rendered).toEqual({type:"line",smooth:true,step:false});
  146 |       const result=await chart.evaluate((e:any)=>{
  147 |         const source=e.data,options=e.options;
  148 |         try{
  149 |           const start=Date.now()-86400000;
  150 |           const data=Array.from({length:288},(_,i)=>[start+i*300000,10+i%4]);
  151 |           e.options={...options,xAxis:[{type:"time",min:new Date(start),max:new Date(start+86400000)}]};
  152 |           e.data=[{...source[0],data,type:"line"}];
  153 |           const series=e._getSeries();
  154 |           return {count:series[0].data.length,first:series[0].data[0][1],raw:e.data[0].data.length};
  155 |         }finally{e.data=source;e.options=options;}
  156 |       });
  157 |       expect(result).toEqual({count:6,first:13,raw:288});
  158 |     }
  159 |     await page.goto("/mha-theme-park/charts");
  160 |     const editor=page.locator("mha-theme-park-editor"),field=(key:string)=>editor.locator(`[data-setting="${key}"]`);
  161 |     for(const style of ["native","filled","vertical-bars","horizontal-bars"]){
  162 |       await write({"charts.style":style,"charts.barInterval":"240","charts.barMethod":"maximum","charts.smooth":true});
  163 |       const bars=style.endsWith("bars");
  164 |       await expect(field("charts.barInterval")).toBeVisible();
  165 |       await expect(field("charts.barMethod")).toBeVisible();
  166 |       for(const key of ["smooth","points","lineWidth","fill"])await expect(field("charts."+key)).toHaveCount(bars?0:1);
  167 |       await expect(field("charts.barSpacing")).toHaveCount(bars?1:0);
  168 |       await expect(editor.locator(".visual-live")).toContainText(bars?"6 barres":"6 points");
  169 |     }
  170 |     await write({"charts.style":"filled","charts.smooth":true});
  171 |     const trace=editor.locator('.visual-live svg path[fill="none"]');
  172 |     await expect(trace).toHaveAttribute("d",/ C /);
  173 |     await field("charts.smooth").locator("ha-switch").click();
  174 |     await expect(trace).toHaveAttribute("d",/L/);
  175 |     await expect(trace).not.toHaveAttribute("d",/ C /);
  176 |   }finally{await ws.call({type:"mha_theme_park/put",...scope,revision:(await read())?.revision??0,entries:old?.entries??{}});ws.close();}
  177 | });
  178 | 
  179 | test("native observations and unknown settings never materialize overrides on module activation",async({page})=>{
  180 |   const tokens=await login(),ws:LabSocket=await connect(tokens);
  181 |   const scope={owner:"personal",dashboard:""};
  182 |   const read=async()=> (await ws.call<Snapshot>({type:"mha_theme_park/get"})).documents.find(d=>d.owner===scope.owner&&d.dashboard===scope.dashboard);
  183 |   const old=await read();
  184 |   const write=async(entries:Entries)=>ws.call({type:"mha_theme_park/put",...scope,revision:(await read())?.revision??0,entries});
  185 |   const editor=page.locator("mha-theme-park-editor"),field=(key:string)=>editor.locator(`[data-setting="${key}"]`);
  186 |   const navigate=async(path:string)=>page.evaluate(path=>{history.pushState(null,"",path);window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:false}}));},path);
  187 |   const chooseBoard=async()=>{
  188 |     const select=editor.locator("#preview-dashboard");
  189 |     if(await select.evaluate((el:any)=>el.value)==="lab-main")return;
  190 |     await select.click();
  191 |     const items=select.locator("ha-dropdown-item");
  192 |     const index=await items.evaluateAll(items=>items.findIndex((el:any)=>el.value==="lab-main"));
  193 |     expect(index).toBeGreaterThanOrEqual(0);
  194 |     await items.nth(index).click();
  195 |   };
  196 |   try{
  197 |     await write({});
  198 |     await page.addInitScript(auth=>localStorage.setItem("hassTokens",JSON.stringify(auth)),tokens);
  199 |     await page.goto("/mha-theme-park/charts");
  200 |     await expect(field("charts.grid")).toHaveAttribute("data-inheritance","unknown");
  201 |     await expect(field("charts.grid").locator("ha-select")).toBeVisible();
  202 |     await expect(editor.locator(".visual-catalog [data-selected=true]")).toContainText("Natif");
  203 |     await editor.locator("#module-suspension").click();
  204 |     await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
  205 |     await navigate("/lab-main/main");
  206 |     const chart=page.locator("state-history-chart-line ha-chart-base").first();
  207 |     await expect(chart).toBeVisible();
  208 |     await expect.poll(()=>chart.evaluate((el:any)=>el.chart?.getOption()?.series?.[0]?.lineStyle?.width)).toBe(1.5);
  209 |     await page.waitForTimeout(4500);
  210 |     await navigate("/mha-theme-park/charts");
  211 |     await expect(editor).toBeVisible();
  212 |     await chooseBoard();
  213 |     await expect(field("charts.axisX")).toHaveAttribute("data-inheritance","inherited");
  214 |     await expect.poll(()=>field("charts.axisX").locator("ha-switch").evaluate((el:any)=>el.checked)).toBe(true);
> 215 |     await expect(field("charts.lineWidth").locator("output")).toHaveText("1.5");
      |                                                               ^ Error: expect(locator).toHaveText(expected) failed
  216 |     await expect(field("charts.fill").locator("output")).toHaveText("100 %");
  217 |     await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
  218 |     await navigate("/mha-theme-park/gauges");
  219 |     await chooseBoard();
  220 |     await expect(field("gauges.thickness").locator("output")).toHaveText("12");
  221 |     await expect.poll(()=>field("gauges.thresholdColors").locator("ha-switch").evaluate((el:any)=>el.checked)).toBe(true);
  222 |     await editor.locator("#module-suspension").click();
  223 |     await expect.poll(async()=> (await read())?.entries).toEqual({"module.charts.suspended":{value:false,apply:"frontend"},"module.gauges.suspended":{value:false,apply:"frontend"}});
  224 |   }finally{await write(old?.entries??{});ws.close();}
  225 | });
  226 | 
```