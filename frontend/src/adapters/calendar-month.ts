import { PhoneAgenda } from "./calendar-agenda";
import { html, render } from "lit";
import { calendarColors } from "../calendar-colors";
import type { HassElement } from "../ha";
import type { Values } from "../registry";
import { mobilePhone } from "./header";
import { acrossShadow } from "./shadow";

import { PhoneTimeGrid, type CalendarEntry as Entry } from "./calendar-time-grid";

interface Calendar {
  view:{type:string;currentStart:Date;activeStart:Date;activeEnd:Date};
  gotoDate(day:string):void;
  getEvents():Entry[];
  getDate():Date;
  getOption(name:string):any;
  setOption(name:string,value:unknown):void;
  on(name:string,listener:()=>void):void;
  off(name:string,listener:()=>void):void;
  dataManager?:{optionOverrides?:{dateClick?:unknown};stableDynamicOptionOverrides?:{dateClick?:unknown}};
}

const isoDate = new Intl.DateTimeFormat("sv-SE");
const dayKey = (date:Date)=>isoDate.format(date);
const dateAtNoon = (date:string)=>new Date(date+"T12:00:00");

// FullCalendar returns local ISO strings. End dates and midnight are exclusive.
export function coversDay(event:Pick<Entry,"startStr"|"endStr">,day:string) {
  const start=event.startStr.slice(0,10);
  if(day===start)return true;
  const end=event.endStr.slice(0,10);
  return start<day && (day<end || (day===end && /T(?!00:00:00(?:[.+Z-]|$))/.test(event.endStr)));
}

export class CalendarMonth {
  #active?:{grid:HTMLElement;calendar:Calendar;key:string;dispose:()=>void};

  apply(hosts:Set<HTMLElement>,values:Values) {
    const host=values["native.calendar"]===true && mobilePhone()
      ? [...hosts].find(h=>h.isConnected && h.hasAttribute("narrow") && acrossShadow(h,"ha-panel-calendar")) as HassElement | undefined
      : undefined;
    const grid=host?.shadowRoot?.querySelector<HTMLElement>("#calendar");
    const calendar=(host as {calendar?:Calendar}|undefined)?.calendar;
    if(!host || !grid || !calendar?.getEvents || !calendar.on || !calendar.off ||
        !calendar.dataManager?.stableDynamicOptionOverrides) return this.clear();
    const colors=new Map(calendarColors(host.hass,values).map(c=>[c.id,c.override??c.inherited]));
    const language=host.hass?.language;
    const key=JSON.stringify([language,...colors]);
    if(this.#active?.grid===grid && this.#active.calendar===calendar && this.#active.key===key)return;
    this.clear();
    const override=calendar.dataManager.stableDynamicOptionOverrides.dateClick;
    if(override!==undefined && override!==calendar.dataManager.optionOverrides?.dateClick)return;
    const nativeDate=calendar.getOption("dateClick");
    const open=calendar.getOption("eventClick");
    if(typeof nativeDate!=="function" || typeof open!=="function")return;

    const agenda=new PhoneAgenda();
    const hourly=new PhoneTimeGrid();
    const details=document.createElement("section");
    details.dataset.mhaOwned="month-agenda";
    details.setAttribute("aria-live","polite");
    const buttons=new Map<HTMLElement,HTMLButtonElement>();
    const color=(e:Entry)=>colors.get(e.extendedProps.calendar) || e.color || "var(--primary-color)";
    const weekday=new Intl.DateTimeFormat(language,{weekday:"short"});
    const clock=new Intl.DateTimeFormat(language,{hour:"numeric",minute:"2-digit"});
    const time=(e:Entry)=>e.allDay ? calendar.getOption("allDayText") :
      [e.startStr,e.endStr].filter(Boolean).map(s=>clock.format(new Date(s))).join(" – ");
    let selected="",month="",frame=0;
    const reset=()=>{
      buttons.forEach(b=>b.remove());
      buttons.clear();
      grid.querySelectorAll("[data-mha-weekday]").forEach(el=>el.removeAttribute("data-mha-weekday"));
      details.remove();
      grid.removeAttribute("data-mha-month");
      host.removeAttribute("data-mha-phone-month");
      month="";
    };
    const select=(date:string)=>{
      if(selected!==date)details.scrollTop=0;
      selected=date;
      schedule();
    };
    // FullCalendar also treats the end of short drags as date clicks.
    // The phone grid's buttons already handle taps and keyboard activation.
    const dateClick=(info:{dateStr:string})=>{
      if(!grid.hasAttribute("data-mha-month"))nativeDate(info);
    };
    const today=()=>select(dayKey(new Date()));
    const todayButton=host.shadowRoot?.querySelector(".header .today");
    const update=()=>{
      frame=0;
      const view=calendar.view.type;
      if(host.hasAttribute("narrow") && view==="listWeek"){
        hourly.clear();
        if(month)reset();
        return agenda.update(grid,calendar,language,color,time,open,coversDay,calendar.getOption("noEventsText"),schedule);
      }
      agenda.clear();
      if(host.hasAttribute("narrow") && (view==="dayGridWeek" || view==="dayGridDay")){
        if(month)reset();
        return hourly.update(grid,view,calendar.getEvents(),language,color,open,schedule);
      }
      hourly.clear();
      const cells=[...grid.querySelectorAll<HTMLElement>(".ha-fc-dayGridMonth [role=cell][data-date]")];
      if(!host.hasAttribute("narrow") || calendar.view.type!=="dayGridMonth" || !cells.length || cells.length%7) return reset();
      const current=dayKey(calendar.view.currentStart).slice(0,7);
      if(current!==month){
        month=current;
        selected=dayKey(calendar.getDate());
        details.scrollTop=0;
      }
      if(!cells.some(c=>c.dataset.date===selected))selected=current+"-01";
      const events=calendar.getEvents().sort((a,b)=>Number(b.allDay)-Number(a.allDay)||a.startStr.localeCompare(b.startStr)||b.endStr.localeCompare(a.endStr));
      for(const [cell,button] of buttons)if(!grid.contains(cell)){button.remove();buttons.delete(cell);}
      grid.querySelectorAll<HTMLElement>(".ha-fc-day-header-inner").forEach((el,i)=>{
        const day=cells[i]?.dataset.date;
        if(day) {
          const text=weekday.format(dateAtNoon(day));
          if(el.dataset.mhaWeekday!==text)el.dataset.mhaWeekday=text;
        }
      });
      const lastWeek=cells.at(-7)!.dataset.date!.slice(0,7)!==month;
      const rows=cells.length/7-Number(lastWeek);
      const marker=String(rows);
      if(grid.dataset.mhaMonth!==marker)grid.dataset.mhaMonth=marker;
      host.toggleAttribute("data-mha-phone-month",true);
      if(!details.isConnected)grid.after(details);
      // Preserve each multi-day bar's lane until the end of the week.
      const lanes=new Map<Entry,number>();
      cells.forEach((cell,index)=>{
        const day=cell.dataset.date!;
        const entries=events.filter(e=>coversDay(e,day));
        if(index%7===0)lanes.clear();
        for(const event of lanes.keys())if(!coversDay(event,day))lanes.delete(event);
        for(const event of entries){
          if(lanes.size===3)break;
          if(!lanes.has(event))lanes.set(event,[0,1,2].find(i=>![...lanes.values()].includes(i))!);
        }
        let button=buttons.get(cell);
        if(!button){
          button=document.createElement("button");
          button.dataset.mhaOwned="month-date";
          button.onclick=()=>select(cell.dataset.date!);
          buttons.set(cell,button);
        }
        if(button.parentElement!==cell)cell.append(button);
        const label=cell.querySelector(".ha-fc-day-top > div")?.textContent || day;
        const next=[label,...entries.map(e=>e.title)].join(", ");
        if(button.ariaLabel!==next)button.ariaLabel=next;
        const pressed=String(day===selected);
        if(button.getAttribute("aria-pressed")!==pressed)button.setAttribute("aria-pressed",pressed);
        const paint=entries.length?color(entries[0]!):"transparent";
        if(button.style.getPropertyValue("--day-color")!==paint)button.style.setProperty("--day-color",paint);
        render(html`${[...lanes].map(([e,lane])=>html`<i style=${"background-color:"+color(e)+";grid-row:"+(lane+1)}
          ?data-before=${index%7!==0 && coversDay(e,cells[index-1]!.dataset.date!)}
          ?data-after=${index%7!==6 && coversDay(e,cells[index+1]!.dataset.date!)}></i>`)}`,button);
      });
      const date=dateAtNoon(selected);
      const entries=events.filter(e=>coversDay(e,selected));
      render(html`<h2>${date.getDate()} <span>${date.toLocaleDateString(language,{weekday:"short"})}</span></h2>
        ${!entries.length?html`<p>${calendar.getOption("noEventsText")}</p>`:entries.map(event=>html`
          <button class="ha-fc-list-event" style=${"--fc-event-color:"+color(event)}
            @click=${()=>open({event})}>
            <span class="ha-fc-dot"></span><div><div class="ha-fc-list-event-title">${event.title}</div>
            <div class="ha-fc-list-event-time">${time(event)}</div></div>
          </button>`)}`,details);
    };
    const schedule=()=>{
      if(!frame)frame=requestAnimationFrame(()=>{
        try {update();} catch {this.clear();}
      });
    };
    const observer=new MutationObserver(records=>{
      if(records.some(r=>!(r.target as Element).closest?.("[data-mha-owned]")))schedule();
    });
    this.#active={grid,calendar,key,dispose:()=>{
      agenda.clear();
      hourly.clear();
      observer.disconnect();
      cancelAnimationFrame(frame);
      todayButton?.removeEventListener("click",today);
      calendar.off("eventsSet",schedule);
      calendar.off("datesSet",schedule);
      reset();
      // Undefined disables date clicks on HA's FullCalendar build.
      if(calendar.dataManager?.stableDynamicOptionOverrides?.dateClick===dateClick)calendar.setOption("dateClick",nativeDate);
    }};
    observer.observe(host,{attributes:true,attributeFilter:["narrow"]});
    observer.observe(grid,{childList:true,subtree:true,attributes:true,attributeFilter:["data-date"]});
    todayButton?.addEventListener("click",today);
    calendar.on("eventsSet",schedule);
    calendar.on("datesSet",schedule);
    calendar.setOption("dateClick",dateClick);
    schedule();
  }

  clear(){
    this.#active?.dispose();
    this.#active=undefined;
  }
}
