import { calendarKey, calendarRoles } from "../calendar-colors";
import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

interface EventArgs { event?: { extendedProps?: { calendar?: string } } }
interface Calendar {
  dataManager?: { optionOverrides?: {eventClass?:unknown}; stableDynamicOptionOverrides?: {eventClass?:unknown} };
  setOption(name:string,value:unknown):void;
}

// FullCalendar exposes the entity on each event. Native colors alone are
// ambiguous when multiple calendars share the same HA color.
function eventClass({event}:EventArgs) {
  const id=event?.extendedProps?.calendar;
  return id && /^calendar\.[a-z0-9_]+$/.test(id) ? "mha-"+id.replace(".","-") : "";
}

export class CalendarEvents {
  #active=new Set<Calendar>();

  apply(hosts:Set<HTMLElement>,values:Values) {
    const next=new Set<Calendar>();
    if(values[calendarKey] || calendarRoles.some(key=>values[key]!==undefined)){
      for(const host of hosts){
        if(!acrossShadow(host,"ha-panel-calendar"))continue;
        const calendar=(host as HTMLElement & {calendar?:Calendar}).calendar;
        const manager=calendar?.dataManager;
        if(!calendar?.setOption || manager?.optionOverrides?.eventClass!=="ha-fc-event" || !manager.stableDynamicOptionOverrides)continue;
        const current=manager.stableDynamicOptionOverrides.eventClass;
        if(current!==undefined && current!==eventClass)continue;
        if(current!==eventClass)calendar.setOption("eventClass",eventClass);
        next.add(calendar);
      }
    }
    for(const calendar of this.#active){
      if(!next.has(calendar) && calendar.dataManager?.stableDynamicOptionOverrides?.eventClass===eventClass)
        calendar.setOption("eventClass",undefined);
    }
    this.#active=next;
  }
}
