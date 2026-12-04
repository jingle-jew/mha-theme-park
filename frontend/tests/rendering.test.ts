import { expect, it } from "vitest";
import { customizeOption } from "../src/charts/echarts";
import { gaugeAvailable, gaugeStyles } from "../src/charts/gauge-geometry";
import { wallMode } from "../src/wall/daylight";

it("uses native chart data and only customizes supported series", () => {
  const data = [[1700000000000, 21], [1700000300000, null], [1700000600000, 29]];
  const config = { xAxis: { type: "time", axisLabel: { color: "#ccc" } }, yAxis: { type: "value" }, tooltip: { formatter: () => "native" },
    series: [{ type: "line", id: "sensor.lab_temperature", data, connectNulls: false }] };
  const result = customizeOption(config, {
    style: "step", width: 0, fill: 0, animation: false, grid: false, timeAxis: false, colors: { "sensor.lab_temperature": "#356" },
  }, "#003355");
  expect(result.supported).toBe(true);
  expect(result.option.series).toEqual([expect.objectContaining({ data, connectNulls: false, step: "end", lineStyle: { color: "#356", width: 0 }, areaStyle: { opacity: 0 } })]);
  expect(result.option.tooltip).toBe(config.tooltip);
  expect(result.option.yAxis).toEqual({ type: "value", splitLine: { show: false } });
  expect(result.option.animation).toBe(false);
  expect(config.series[0]).not.toHaveProperty("step");
  expect(customizeOption(config, { style: "columns" }, "#000").option.series).toEqual([expect.objectContaining({ type: "bar" })]);
  expect(customizeOption(config, { style: "bars" }, "#000").supported).toBe(false);
  expect(customizeOption(config, { style: "band" }, "#000").supported).toBe(false);
  const bounds = [
    { id: "sensor.lab_temperature-min", type: "line", stack: "limits", data: [[1, 13]] },
    { id: "sensor.lab_temperature-max", type: "line", stack: "limits", data: [[1, 9, 22]], areaStyle: {} },
  ];
  expect(customizeOption({ ...config, series: bounds }, { style: "band" }, "#000").supported).toBe(true);
});

it("requires actual metadata for specialized gauges and real bounds for every geometry", () => {
  const common = { min: 0, max: 100, value: 21 };
  expect(gaugeStyles).toHaveLength(11);
  expect(gaugeAvailable("ruler", common)).toBe(true);
  expect(gaugeAvailable("ruler", { ...common, max: 0 })).toBe(false);
  expect(gaugeAvailable("thermo", { ...common, unit: "°C" })).toBe(true);
  expect(gaugeAvailable("battery", { ...common, unit: "%" })).toBe(false);
  expect(gaugeAvailable("battery", { ...common, unit: "%", deviceClass: "battery" })).toBe(true);
  expect(gaugeAvailable("tank", common)).toBe(false);
  expect(gaugeAvailable("pulse", { ...common, unit: "bpm" })).toBe(true);
  expect(gaugeAvailable("air", { ...common, deviceClass: "pm25" })).toBe(true);
  expect(gaugeAvailable("sun", { ...common, unit: "lx" })).toBe(true);
});

it("evaluates overnight day ranges and uses HA if the sun is unavailable", () => {
  const settings = { "wall.mode": "schedule", "wall.day": "20:00", "wall.night": "05:30" };
  expect(wallMode(settings, "dark", false, undefined, new Date(2026, 11, 4, 2))).toBe("light");
  expect(wallMode(settings, "light", false, undefined, new Date(2026, 11, 4, 10))).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, undefined)).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, { entity_id: "sun.sun", state: "above_horizon", attributes: {} })).toBe("light");
});
