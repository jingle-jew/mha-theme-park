import { describe, expect, it } from "vitest";
import { definitions } from "../src/registry";
import { numericSeries, styleChartOptions, styleChartSeries, supportsHorizontal } from "../src/adapters/charts";
import { gaugeColor, gaugeFraction } from "../src/adapters/gauges";
import { aggregationRequested, aggregatePoints, barPlan, intervalMinutes } from "../src/adapters/bar-aggregation";
import { moreInfoBand, aggregationLabel } from "../src/adapters/more-info-bars";
import { chartObservation, nativeChartObservation, consensus, mergeObservations } from "../src/adapters/visual-inheritance";

const options = { xAxis: { type: "time", min: 0, max: 100 }, yAxis: { type: "value", name: "°C" }, tooltip: { trigger: "axis" } };
const data = [[0, -5], [10, 20]];
const series = [{ type: "line", id: "sensor.test", data, step: "end", lineStyle: { width: 1.5 } }];
describe("native visual adapters", () => {
  it("reads native chart options without replacing missing values with false",()=>{
    const chart={xAxis:[{show:true,axisLabel:{show:true},splitLine:{show:true}}],yAxis:[{show:true,axisLabel:{show:true},splitLine:{show:false}}],
      series:[{type:"line",step:"end",smooth:true,showSymbol:false,lineStyle:{width:1.5},color:"#123456"}],tooltip:[{show:true}]};
    expect(chartObservation(chart)).toEqual({"charts.axisX":"Oui","charts.axisY":"Oui","charts.grid":"Variable","charts.tooltip":"Oui",
      "charts.smooth":"Non","charts.points":"Non","charts.lineWidth":"1.5","charts.fill":"0","charts.color":"#123456"});
    expect(chartObservation({series:[{type:"line"}]})).toEqual({"charts.fill":"0"});
    expect(chartObservation({series:[{type:"custom"}],xAxis:chart.xAxis})).toEqual({});
    expect(consensus(["Oui",undefined])).toBeUndefined();
    expect(consensus(["Oui","Non",undefined])).toBe("Variable");
    expect(mergeObservations([{"charts.smooth":"Oui"},{"charts.smooth":"Non"}])).toEqual({"charts.smooth":"Variable"});
  });
  it("resolves native series colors and HA defaults before styling",()=>{
    const options={xAxis:{type:"time",splitLine:{show:false}},yAxis:{type:"value"},tooltip:{trigger:"axis"}};
    const raw=[{type:"line",itemStyle:{color:"#835455"},lineStyle:{width:2.5},showSymbol:false,smooth:true,areaStyle:{opacity:.2}}];
    const observed=nativeChartObservation(options,raw,["#123456"]);
    expect(observed).toMatchObject({"charts.axisX":"Oui","charts.axisY":"Oui","charts.grid":"Variable","charts.tooltip":"Oui","charts.lineWidth":"2.5","charts.smooth":"Oui","charts.points":"Non","charts.fill":"20","charts.color":"#835455"});
    expect(nativeChartObservation(options,[{type:"line"}],["#123456"])).toMatchObject({"charts.color":"#123456","charts.lineWidth":"1.5","charts.smooth":"Non","charts.points":"Oui","charts.fill":"0"});
    expect(chartObservation({series:[{type:"bar",itemStyle:{color:"#112233"}}]})).toEqual({"charts.color":"#112233"});
    expect(chartObservation({series:[{type:"line"},{type:"line"}],color:["#112233","#445566"]})["charts.color"]).toBe("Variable");
    expect(styleChartSeries(raw,{"charts.grid":false},false)).toEqual(raw);
  });
  it("uses the accent for a single series, with explicit chart color taking precedence", () => {
    const accent = {"palette.accent":"#ff9900"};
    const [styled] = styleChartSeries(series, accent, false);
    expect(styled?.color).toBe("#ff9900");
    expect(styled?.lineStyle).toMatchObject({color:"#ff9900",width:1.5});
    expect(styleChartSeries(series, {...accent,"charts.color":"#123456"}, false)[0]?.color).toBe("#123456");
    expect(styleChartSeries([...series,{...series[0]!,id:"sensor.other",color:"blue"}],accent,false)[1]?.color).toBe("blue");
    expect(styleChartSeries(series,{},false)[0]).toEqual(series[0]);
  });
  it("forces visible point symbols on native history and statistics without affecting tooltips or band geometry",()=>{
    const history={type:"line",id:"sensor.history",symbol:"circle",symbolSize:1,showSymbol:false,tooltip:{show:true},data};
    const stats={...history,id:"sensor.temp-mean",symbol:"none"};
    const band=[{...stats,id:"sensor.temp-min",stack:"band-sensor.temp",color:"#33445500"},stats,{...stats,id:"sensor.temp-max",stack:"band-sensor.temp",color:"#33445500"}];
    for(const source of [history,stats]){
      expect(styleChartSeries([source],{"charts.points":true},false)[0]).toMatchObject({showSymbol:true,symbol:"circle",symbolSize:5,showAllSymbol:true,tooltip:source.tooltip,data});
      expect(styleChartSeries([source],{"charts.points":false},false)[0]).toMatchObject({showSymbol:false,symbol:"none",tooltip:source.tooltip});
      expect(styleChartSeries([source],{},false)).toEqual([source]);
    }
    const enabled=styleChartSeries(band,{"charts.points":true},false);
    expect(enabled.map(s=>s.symbol)).toEqual(["none","circle","none"]);
    expect(enabled[0]?.stack).toBe("band-sensor.temp");
    expect(enabled[2]?.data).toBe(band[2]!.data);
    expect(nativeChartObservation(options,band,[])["charts.points"]).toBe("Non");
    expect(chartObservation({series:[{...stats,showSymbol:true}]})["charts.points"]).toBe("Non");
    expect(chartObservation({series:[{...stats,symbol:"circle",symbolSize:0,showSymbol:true}]})["charts.points"]).toBe("Non");
    expect(chartObservation({series:enabled})["charts.points"]).toBe("Oui");
    const bar={type:"bar",data};
    expect(styleChartSeries([bar],{"charts.points":true},false)).toEqual([bar]);
    expect(styleChartOptions(options,{"charts.points":true},false)).toEqual(options);
  });
  it("formats the actual aggregation interval with localized units", () => {
    expect(aggregationLabel(15,"fr")).toBe("Agrégé sur 15 minutes");
    expect(aggregationLabel(60,"fr")).toMatch(/^Agrégé sur 1\sheure$/);
    expect(aggregationLabel(120,"fr")).toMatch(/^Agrégé sur 2\sheures$/);
    expect(aggregationLabel(240,"en")).toBe("Aggregated over 4 hours");
    expect(aggregationLabel(1440,"en")).toBe("Aggregated over 1 day");
  });
  it("aggregates HA more-info statistic bands with actual min/mean/max rather than stacked differences", () => {
    const data=Array.from({length:288},(_,i)=>[i*300000,10+i%4]);
    const band=[
      {id:"sensor.test-min",type:"line",stack:"band-sensor.test",data:data.map(([t,v])=>[t,v!-2])},
      {id:"sensor.test-mean",type:"line",color:"blue",data},
      {id:"sensor.test-max",type:"line",stack:"band-sensor.test",data:data.map(([t,v])=>[t,5,v!+3])},
    ];
    const ctx={axis:{type:"time",min:0,max:86400000},pixels:480};
    const make=(method:string)=>moreInfoBand(band,{"charts.barInterval":"240","charts.barMethod":method},ctx)!;
    expect(make("mean-values").plan.data[0]).toHaveLength(6);
    expect(make("mean-values").plan.data[0]![0]![1]).toBe(11.5);
    expect(make("minimum").plan.data[0]![0]![1]).toBe(8);
    expect(make("maximum").plan.data[0]![0]![1]).toBe(16);
    expect(make("maximum").originalIndex).toBe(1);
    expect(make("maximum").series.color).toBe("blue");
    expect(band[2]!.data[0]).toEqual([0,5,13]);
    expect(barPlan(band,{},ctx)).toBeUndefined();
    expect(moreInfoBand([{...band[0]!,stack:"other"},...band.slice(1)],{},ctx)).toBeUndefined();
  });
  it("groups a full day of five-minute readings into spaced hourly bars", () => {
    const data=Array.from({length:288},(_,i)=>[i*300000,i]);
    const source=[{type:"line",data}];
    const context={axis:{type:"time",min:new Date(0),max:new Date(86400000)},pixels:480};
    const plan=barPlan(source,{},context)!;
    expect(plan.minutes).toBe(60);
    expect(plan.data[0]).toHaveLength(24);
    expect(plan.data[0]![0]).toEqual([1800000,5.5]);
    expect(plan.width).toBe(14);
    const styled=styleChartSeries(source,{"charts.style":"vertical-bars","charts.barSpacing":50},false,context);
    expect(styled[0]).toMatchObject({type:"bar",barWidth:10});
    expect(source[0]!.data).toHaveLength(288);
    expect(styleChartSeries(source,{"charts.style":"native","charts.barSpacing":50},false,context)).toEqual(source);
    expect(styleChartSeries(source,{"charts.style":"filled"},false,context)[0]!.data).toBe(data);
    expect(intervalMinutes(86400000,240,"auto")).toBe(120);
    expect(barPlan(source,{"charts.barInterval":"15"},context)!.data[0]).toHaveLength(96);
    expect(barPlan([{type:"bar",data}],{},context)).toBeUndefined();
    expect(barPlan(source,{}, {...context,axis:{type:"category"}})).toBeUndefined();
  });
  it("handles missing and zero samples, time order and explicit aggregation methods", () => {
    const data:[number,number|null][]=[[1000,4],[500,0],[2000,null],[3000,-2],[4500,null]];
    const reduce=(method:string)=>aggregatePoints(data,4000,method,0,8000);
    expect(reduce("mean-values")).toEqual([[2000,2/3],[6000,null]]);
    expect(reduce("minimum")[0]![1]).toBe(-2);
    expect(reduce("maximum")[0]![1]).toBe(4);
    expect(reduce("last-value")[0]![1]).toBe(-2);
    expect(reduce("sum-values")[0]![1]).toBe(2);
  });
  it("aggregates compatible curves only when requested and keeps all original samples on reset", () => {
    const data=Array.from({length:288},(_,i)=>[i*300000,10+i%4]);
    const source=[{type:"line",data,step:"end",sampling:"lttb"}];
    const context={axis:{type:"time",min:0,max:86400000},pixels:480};
    for(const style of ["native","filled"]){
      const base={"charts.style":style};
      expect(aggregationRequested(base)).toBe(false);
      expect(styleChartSeries(source,base,false,context)[0]!.data).toBe(data);
      const aggregate=styleChartSeries(source,{...base,"charts.barInterval":"240","charts.barMethod":"maximum"},false,context)[0]!;
      expect(aggregate.type).toBe("line");
      expect(aggregate.data).toHaveLength(6);
      expect((aggregate.data as number[][])[0]).toEqual([7200000,13]);
      expect(aggregate.sampling).toBe("none");
      expect(styleChartSeries(source,{...base,"charts.barInterval":"none","charts.barMethod":"maximum"},false,context)[0]!.data).toBe(data);
      expect(styleChartSeries(source,{...base,"charts.barMethod":"minimum"},false,context)[0]!.data).toHaveLength(24);
    }
    expect(styleChartSeries(source,{"charts.style":"vertical-bars","charts.barInterval":"none"},false,context)[0]!.data).toBe(data);
    expect(styleChartSeries([{...source[0]!,stack:"complex"}],{"charts.barInterval":"240"},false,context)[0]!.data).toBe(data);
    expect(source[0]!.data).toHaveLength(288);
  });
  it("contains exactly four variants per module", () => {
    expect(definitions["charts.style"]!.choices).toEqual(["native","filled","vertical-bars","horizontal-bars"]);
    expect(definitions["gauges.style"]!.choices).toEqual(["native","graduated","vertical-slider","horizontal-slider"]);
  });
  it("keeps native numeric data and independently controls axes and grid", () => {
    const out = styleChartOptions(options, { "charts.axisX": false, "charts.grid": true }, false);
    expect(out.xAxis).toMatchObject({ type: "time", show: true, axisLabel:{show:false}, axisLine:{show:false}, splitLine: { show: true } });
    expect(out.yAxis).toMatchObject({ type: "value", splitLine: { show: true } });
    expect(options.xAxis).not.toHaveProperty("show");
    expect(styleChartSeries(series, { "charts.style": "native" }, false)).toEqual(series);
    expect(numericSeries([{type:"custom"}])).toBe(false);
  });
  it("fills curves and converts series without mutating input", () => {
    expect(styleChartSeries(series, { "charts.style":"filled", "charts.fill": 40 }, false)[0]).toMatchObject({ areaStyle: { opacity: .4 }, data });
    expect(styleChartSeries(series, { "charts.style":"vertical-bars" }, false)[0]).toMatchObject({ type:"bar", data });
    expect(series[0]!.type).toBe("line");
    expect(series[0]!.step).toBe("end");
    expect(styleChartSeries(series, { "charts.style":"native", "charts.smooth":true }, false)[0]).toMatchObject({smooth:true,step:false});
    expect(styleChartSeries(series, { "charts.style":"native", "charts.smooth":false }, false)[0]).toMatchObject({smooth:false,step:false});
    expect(styleChartSeries(series, { "charts.style":"native" }, false)[0]!.step).toBe("end");
  });
  it("transposes simple numeric graphs only", () => {
    expect(supportsHorizontal(options, series)).toBe(true);
    expect(supportsHorizontal(options, series, true)).toBe(false);
    expect(supportsHorizontal({ ...options, tooltip: { formatter: () => "" } }, series)).toBe(false);
    expect(supportsHorizontal({ ...options, tooltip: { formatter: () => "" } }, series, false, true)).toBe(true);
    expect(styleChartOptions(options, {"charts.tooltip":true}, true).tooltip).toMatchObject({show:true,axisPointer:{axis:"y"}});
    expect(styleChartOptions(options, {}, true)).toMatchObject({ xAxis:{type:"value"}, yAxis:{type:"time"}, dataZoom:[] });
    expect(styleChartSeries(series, { "charts.style":"horizontal-bars" }, true)[0]).toMatchObject({ type:"bar", encode:{x:1,y:0}, data });
  });
  it("normalizes gauge values including negative and non-100 ranges", () => {
    expect(gaugeFraction(15, -20, 50)).toBe(.5);
    expect(gaugeFraction(-99, -20, 50)).toBe(0);
    expect(gaugeFraction("99", -20, 50)).toBe(1);
    expect(gaugeFraction("unavailable", 0, 100)).toBeUndefined();
    expect(gaugeFraction(0, 10, 10)).toBeUndefined();
    expect(gaugeFraction(null, 0, 100)).toBeUndefined();
    expect(gaugeColor(21, [{level:33,stroke:"red"},{level:-20,stroke:"green"},{level:20,stroke:"yellow"}], "blue")).toBe("yellow");
  });
});
