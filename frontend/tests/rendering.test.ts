import { expect, it } from "vitest";
import { customizeOption } from "../src/charts/echarts";
import { gaugeAvailable, gaugeStyles } from "../src/charts/gauge-geometry";
import { availableStatistics, drawingPoints, groupUnits, historySeries, segments, statisticSeries, supportsBand } from "../src/charts/history-data";
import { actorResolver } from "../src/panel/activity-data";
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

it("keeps dense measurements, gaps, historic unit changes and real stats separate", () => {
  const dense = Array.from({ length: 3200 }, (_, time) => ({ time, value: time === 423 ? -260 : time === 999 ? 181 : Math.sin(time) }));
  const sampled = drawingPoints(dense);
  expect(sampled.length).toBeLessThan(905);
  expect(sampled.at(-1)).toBe(dense.at(-1));
  expect(sampled.map(({ value }) => value)).toContain(-260);
  expect(sampled.map(({ value }) => value)).toContain(181);
  expect(segments([{ time: 0, value: 3 }, { time: 1, value: null }, { time: 2, value: 4 }])).toHaveLength(2);
  const series = historySeries({ sensor: [
    { s: "1.5", lu: 100, a: { unit_of_measurement: "°C" } }, { s: "unavailable", lu: 220 },
    { s: "37", lu: 350, a: { unit_of_measurement: "°F" } },
  ], "input_boolean.switch": [{ s: "on", lu: 123 }] }, { states: {} });
  expect(groupUnits(series)).toHaveLength(3);
  expect(series.find(({ unit }) => unit === "°C")?.samples).toContainEqual({ time: 220000, value: null, state: "unavailable" });
  const raw = { "lab:external": [
    { start: 0, end: 10, mean: 0, min: -3, max: 5 },
    { start: 20, mean: 8 },
  ] };
  expect(availableStatistics(raw)).toEqual(["mean", "min", "max"]);
  const data = statisticSeries(raw, [{ statistic_id: "lab:external", name: "Lab", unit_of_measurement: "°C" }]);
  expect(supportsBand(data[0]!)).toBe(true);
  expect(data[0]!.samples).toEqual([{ time: 0, end: 10, value: 0, min: -3, max: 5 }, { time: 20, value: 8 }]);
  expect(segments(data[0]!.samples)).toHaveLength(2);
});

it("does not assign events to people absent authoritative context", () => {
  const hass = { user: { id: "u", name: "A family member", is_admin: false }, states: {
    "person.test": { entity_id: "person.test", state: "home", attributes: { friendly_name: "A family member", user_id: "u", entity_picture: "/api/photo" } },
  } };
  const actor = actorResolver(hass, []);
  expect(actor({ when: 1, context_user_id: "u" })).toEqual({ kind: "person", name: "A family member", picture: "/api/photo" });
  expect(actor({ when: 1, context_domain: "automation", context_name: "Lighting" })).toMatchObject({ kind: "automation", name: "Lighting" });
  expect(actor({ when: 2, context_user_id: "x" }).name).toMatch(/inaccessible/);
  expect(actor({ when: 3, name: "A family member", entity_id: "person.test" }).kind).toBe("unknown");
});

it("evaluates overnight day ranges and uses HA if the sun is unavailable", () => {
  const settings = { "wall.mode": "schedule", "wall.day": "20:00", "wall.night": "05:30" };
  expect(wallMode(settings, "dark", false, undefined, new Date(2026, 11, 4, 2))).toBe("light");
  expect(wallMode(settings, "light", false, undefined, new Date(2026, 11, 4, 10))).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, undefined)).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, { entity_id: "sun.sun", state: "above_horizon", attributes: {} })).toBe("light");
});
