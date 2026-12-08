import type { Values } from "../registry";

/** Active module defaults are derived, never saved. A custom color is
 * deliberately absent: the chart adapter inherits the active palette. */
export function chartDefaults(values: Values = {}): Values {
  return {
    "charts.style":"native",
    "charts.grid":true,
    "charts.axisX":true,
    "charts.axisY":true,
    "charts.points":false,
    "charts.smooth":false,
    "charts.lineWidth":1.5,
    "charts.fill":values["charts.style"]==="filled"?24:0,
    "charts.tooltip":true,
    "charts.barInterval":"auto",
    "charts.barMethod":"mean-values",
    "charts.barSpacing":30,
  };
}
