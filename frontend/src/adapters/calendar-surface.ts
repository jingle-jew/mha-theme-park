import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { mobilePhone } from "./header";
import { cardPaint } from "./shadows";
import { sidebarFloatingGap } from "./sidebar";

/** Paint the native two-pane body once, including its calendars and controls. */
export function calendarSurfaceRules(root: ShadowRoot, values: Values, surface: string): string {
  if (values["native.calendar"] !== true || !acrossShadow(root.host,"ha-panel-calendar")) return "";
  // On phones the individual days replace the wide two-pane surface.
  const days = root.host.localName === "ha-full-calendar" ? `
    :host([narrow]) #calendar .ha-fc-list-day {
      backdrop-filter:var(--ha-card-backdrop-filter,none); ${surface}
    }
  ` : "";
  if (mobilePhone()) return days;
  let rules = "";
  switch (root.host.localName) {
    case "ha-two-pane-top-app-bar-fixed": rules = `
      .top-app-bar-fixed-adjust {
        top:calc(var(--total-top-app-bar-height,0px) + var(--mha-page-header-top,var(--safe-area-inset-top,0px)))!important;
        margin:var(--mha-sidebar-gap,${sidebarFloatingGap}); padding:0!important;
        border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,12px));
        border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));
        background:${cardPaint}; box-shadow:var(--ha-card-box-shadow,none);
        backdrop-filter:var(--ha-card-backdrop-filter,none); ${surface}
        overflow:hidden;
      }
      .main { min-height:0; height:100%; min-width:0; }
      .content { height:100%; overflow:auto; }
      .pane { min-height:0; }
      .pane > .ha-scrollbar { min-height:0; overflow:auto; }
    `; break;
    case "ha-panel-calendar": rules = `ha-full-calendar { height:100%!important; min-height:0; --calendar-border-width:0; --calendar-border-radius:0; }`; break;
    case "ha-full-calendar": rules = `#calendar { background:transparent!important; border:0; border-radius:0; --fc-classic-background:transparent; }`; break;
  }
  return (days ? `@media(max-width:870px) { ${days} }` : "") +
    (rules ? `@media(min-width:871px) { ${rules} }` : "");
}
