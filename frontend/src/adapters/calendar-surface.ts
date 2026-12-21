import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { mobilePhone } from "./header";
import { cardPaint } from "./shadows";
import { sidebarFloatingGap } from "./sidebar";

/** Paint the native two-pane body once, including its calendars and controls. */
export function calendarSurfaceRules(root: ShadowRoot, values: Values, surface: string): string {
  if (values["native.calendar"] !== true || !acrossShadow(root.host,"ha-panel-calendar")) return "";
  if (mobilePhone()) return root.host.localName === "ha-full-calendar" ? phoneAgenda(surface, Number(values["cards.opacity"] ?? 100)) : "";
  const days = root.host.localName === "ha-full-calendar" ? `
    :host([narrow]) #calendar .ha-fc-list-day {
      backdrop-filter:var(--ha-card-backdrop-filter,none); ${surface}
    }
  ` : "";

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

// Share event card styles across the native fallback, scrolling list and month.
function phoneAgenda(surface: string, opacity: number): string {
  return timeGridStyles + monthStyles + `
    :host([data-mha-sliding]) { overflow-x:clip; }
    [data-mha-owned="continuous-agenda"] + #calendar { position:absolute; visibility:hidden; pointer-events:none; inset:0; }
    [data-mha-owned="continuous-agenda"] {
      overflow-y:auto; overflow-anchor:none; flex:1; min-height:0; padding-bottom:88px;
      .ha-fc-list-day-header { display:flex; align-items:center; flex-wrap:wrap; gap:6px; font-size:15px; font-weight:600; }
      [data-week] { display:flow-root; }
      .empty-week { padding:14px 20px; min-height:90px; font-weight:500; }
      .empty-week p { font-weight:400; color:var(--secondary-text-color); }
    }
    :is([data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) {
      button { font:inherit; cursor:pointer; }
      ha-card { display:block; overflow:clip; }
      ha-card + ha-card { margin-block-start:8px; }
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"]) .ha-fc-list-day {
      margin:0 16px 22px; overflow:visible; background:none; border:0; box-shadow:none;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"]) .ha-fc-list-day-header {
      padding:10px 4px 14px; border:0; background:none; align-items:center;
      justify-content:flex-start; position:static;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"]) .ha-fc-list-day-text {
      margin:0; padding:0; font-size:15px; font-weight:600; color:var(--primary-text-color);
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"]) .ha-fc-list-day [role="listitem"] + [role="listitem"] {
      border:0; margin-block-start:6px;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event {
      display:grid; grid-template-columns:22px minmax(0,1fr); gap:14px; align-items:start;
      box-sizing:border-box; width:100%; padding:14px 16px; min-height:72px;
      --mha-agenda-tint:color-mix(in srgb,var(--fc-event-color) ${opacity * .15}%,transparent);
      background-image:linear-gradient(var(--mha-agenda-tint),var(--mha-agenda-tint));
    }
    /* Let HA paint the event card. Only the translucent calendar tint belongs to the button. */
    :host([narrow]) :is([data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) ha-card > button.ha-fc-list-event {
      border:0; border-radius:var(--ha-card-border-radius,0px); background-color:transparent;
    }
    :host([narrow]) #calendar .ha-fc-listWeek .ha-fc-list-event {
      border-radius:var(--ha-card-border-radius,16px);
      border:var(--ha-card-border-width,0px) solid var(--ha-card-border-color,var(--divider-color));
      box-shadow:var(--ha-card-box-shadow,none); backdrop-filter:var(--ha-card-backdrop-filter,none);
      background-color:${cardPaint}; ${surface}
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event:is(:hover,:focus-visible) {
      --mha-agenda-tint:color-mix(in srgb,var(--fc-event-color) ${opacity * .25}%,transparent);
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event:focus-visible {
      outline:2px solid var(--primary-text-color); outline-offset:-2px;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event .ha-fc-dot {
      margin:2px 0 0; width:20px; height:20px; border:0; border-radius:0;
      background:var(--fc-event-color);
      mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M6 4V2h2v2h8V2h2v2h1q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V7q0-3 3-3zM4 8v2h16V8zM6 13v2h12v-2zM6 17v2h7v-2z'/%3E%3C/svg%3E") center/contain no-repeat;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event > .ha-fc-dot + div {
      display:flex; flex-direction:column; align-items:stretch; gap:3px; min-width:0;
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) :is(.ha-fc-list-event-title,.ha-fc-list-event-time) {
      margin:0; padding:0; width:auto; max-width:none; white-space:normal; overflow-wrap:anywhere;
      order:1; text-align:start; line-height:1.35; font-size:14px; color:var(--secondary-text-color);
    }
    :host([narrow]) :is(#calendar .ha-fc-listWeek,[data-mha-owned="continuous-agenda"],[data-mha-owned="month-agenda"]) .ha-fc-list-event-title {
      order:0; font-size:18px; font-weight:400; color:var(--primary-text-color);
    }
  `;
}

const monthStyles = `
  #calendar[data-mha-month] {
    --month-height:clamp(314px,39dvh,400px);
    height:var(--month-height)!important; flex:0 0 var(--month-height);
    margin:0 10px; width:auto; border:0; background:transparent; --fc-classic-background:transparent;
  }
  #calendar[data-mha-month="6"] { --month-height:clamp(324px,44dvh,440px); }
  #calendar[data-mha-month] :is(.ha-fc-view,.ha-fc-day-row,[role=cell],[role=columnheader],.ha-fc-table-header) {
    border:0; background:transparent;
  }
  #calendar[data-mha-month] .ha-fc-day-header-inner {
    font-size:13px; padding-block:8px; font-weight:500;
  }
  #calendar[data-mha-month] [data-mha-weekday] { font-size:0; }
  #calendar[data-mha-month] [data-mha-weekday]::before {
    content:attr(data-mha-weekday); font-size:12px; text-transform:uppercase;
  }
  #calendar[data-mha-month="5"] .ha-fc-day-row:nth-child(6),
  #calendar[data-mha-month] .ha-fc-day-events { display:none!important; }
  #calendar[data-mha-month] [role=cell] {
    position:relative; overflow:visible; margin:0; border-radius:5px;
  }
  #calendar[data-mha-month] .ha-fc-day-top {
    padding:4px 0 0; pointer-events:none; position:relative; z-index:1;
  }
  #calendar[data-mha-month] .ha-fc-day-number {
    font-size:13px; line-height:21px; min-width:21px; height:21px; font-weight:500;
  }
  #calendar[data-mha-month] .ha-fc-day-number-today {
    background:var(--primary-text-color); color:var(--primary-background-color); border-radius:6px;
  }
  [data-mha-owned="month-date"] {
    position:absolute; inset:2px; padding:0; border:0; border-radius:inherit; cursor:pointer;
    background:color-mix(in srgb,var(--day-color) 15%,color-mix(in srgb,var(--primary-text-color) 5%,transparent));
    display:grid; grid-template-rows:repeat(3,4px); align-content:start; gap:2px; padding-block-start:24px;
  }
  [data-mha-owned="month-date"][aria-pressed=true] {
    box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--primary-text-color) 48%,transparent);
  }
  [data-mha-owned="month-date"]:focus-visible { outline:2px solid var(--primary-color); }
  [data-mha-owned="month-date"] i { height:4px; border-radius:3px; flex-shrink:0; }
  [data-mha-owned="month-date"] i[data-before] { margin-inline-start:-3px; }
  [data-mha-owned="month-date"] i[data-after] { margin-inline-end:-3px; }
  [data-mha-owned="month-agenda"] {
    flex:1 1 auto; min-height:0; overflow:auto; padding:0 16px 88px;
  }
  @media (max-height:680px) {
    :host([narrow][data-mha-phone-month]) { overflow-y:auto; }
    [data-mha-owned="month-agenda"] { flex:none; overflow:visible; }
  }
  [data-mha-owned="month-agenda"] h2 { margin:18px 6px; font-size:28px; font-weight:500; }
  [data-mha-owned="month-agenda"] h2 span { font-size:15px; text-transform:uppercase; vertical-align:middle; }
  [data-mha-owned="month-agenda"] p { color:var(--secondary-text-color); margin-inline:6px; }
`;

// Retain HA's calendar instance, toolbar, navigation and event source.
const timeGridStyles = `
  :host([narrow]) #calendar:has(+ [data-mha-owned="time-grid"]) {
    position:absolute; visibility:hidden; pointer-events:none; inset:0; width:100%;
  }
  [data-mha-owned="time-grid"] {
    display:none;
  }
  :host([narrow]) [data-mha-owned="time-grid"] {
    --axis:42px; display:flex; flex-direction:column; flex:1; min-height:0;
    padding-inline-end:12px; color:var(--primary-text-color);
    .dates,.timeline {
      margin-inline-start:var(--axis); display:grid; grid-template-columns:repeat(var(--days),minmax(0,1fr));
    }
    .dates { max-height:32%; overflow:auto; margin-block:4px 10px; }
    .date {
      margin-inline:1px; padding:0 2px 4px; border-radius:6px; min-width:0;
      background:color-mix(in srgb,var(--tint) 14%,color-mix(in srgb,var(--primary-text-color) 5%,transparent));
    }
    time { display:flex; align-items:center; gap:4px; flex-direction:column; padding:6px 0;
      font-size:11px; text-transform:uppercase; }
    time b { font-size:15px; padding:2px 4px; border-radius:6px; }
    time[aria-current=date] b { background:var(--primary-text-color); color:var(--primary-background-color); }
    button {
      display:block; width:100%; border:0; cursor:pointer; border-radius:4px; font:inherit;
      font-size:12px; line-height:1.25; padding:4px 3px; text-align:start;
      white-space:nowrap; overflow:hidden; text-overflow:ellipsis; box-sizing:border-box;
    }
    button:focus-visible { outline:2px solid var(--primary-text-color); outline-offset:-2px; z-index:2; }
    .date button + button { margin-block-start:3px; }
    .hours { overflow:auto; flex:1; min-height:0; padding-block:12px 96px; }
    .timeline {
      position:relative; height:calc(24 * var(--hour));
      background:repeating-linear-gradient(to bottom,var(--divider-color) 0 1px,transparent 1px var(--hour));
      border-bottom:1px solid var(--divider-color);
    }
    .timeline::before {
      content:""; position:absolute; inset:0; pointer-events:none; opacity:.6;
      background:radial-gradient(circle at center,var(--divider-color) 1px,transparent 1px) 0 0/5px var(--hour);
    }
    .tick,.stamp {
      position:absolute; inset-inline-end:100%; transform:translateY(-50%); padding-inline-end:6px;
      font-variant-numeric:tabular-nums; font-size:12px; color:var(--secondary-text-color);
    }
    .slots { position:relative; min-width:0; }
    .slots button { position:absolute; white-space:normal; overflow-wrap:anywhere; min-height:16px;
      border:1px solid var(--primary-background-color); }
    .slots button { display:flex; flex-direction:column; align-items:stretch; }
    &[data-mode=week] .slots button { padding:3px 2px; font-size:11px; }
    &[data-mode=week] button span { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    small { display:block; font-size:11px; }
    .now { position:absolute; width:100%; height:2px; background:var(--error-color); pointer-events:none; }
    .now::before { content:""; position:absolute; top:-4px; border:5px solid transparent;
      border-inline-start:8px solid var(--error-color); }
    .stamp { color:var(--error-color); background:var(--primary-background-color); font-size:11px; }
    &[data-mode=day] {
      .date { background:none; }
      time { flex-direction:row-reverse; justify-content:flex-end; gap:10px; text-transform:none; font-size:16px; }
      time b { font-size:23px; }
      button { font-size:14px; padding:6px 8px; }
      .date button { min-height:40px; white-space:normal; }
    }
  }
`;
