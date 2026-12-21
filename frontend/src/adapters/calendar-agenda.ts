import {html,render} from "lit";
import {repeat} from "lit/directives/repeat.js";
import {styleMap} from "lit/directives/style-map.js";
import type {CalendarEntry as Entry} from "./calendar-time-grid";

const iso=new Intl.DateTimeFormat("sv-SE");
function shift(date:Date,days:number){
  const result=new Date(date);
  result.setDate(result.getDate()+days);
  return result;
}

// Calendar arithmetic preserves local midnight across DST transitions.
export function agendaWindow(anchor:Date,today:Date){
  const first=new Date(today.getFullYear()-2,today.getMonth(),today.getDate());
  const last=new Date(today.getFullYear()+2,today.getMonth(),today.getDate());
  const start=new Date(anchor),end=shift(anchor,7);
  for(let i=0;i<8;i++){
    if(start>first)start.setDate(start.getDate()-7);
    if(end<last)end.setDate(end.getDate()+7);
  }
  return {start,end};
}

interface AgendaCalendar {
  view:{type:string;activeStart:Date;activeEnd:Date};
  gotoDate(day:string):void;
  getEvents():Entry[];
}

/** Shared event surface for the phone list and the selected day below the month. */
export function agendaEventCard(event:Entry,color:string,time:string,open:(info:{event:Entry})=>void){
  return html`<ha-card>
    <button class="ha-fc-list-event" type="button"
      style=${styleMap({"--fc-event-color":color})} @click=${()=>open({event})}>
      <span class="ha-fc-dot"></span>
      <div>
        <div class="ha-fc-list-event-title">${event.title}</div>
        <div class="ha-fc-list-event-time">${time}</div>
      </div>
    </button>
  </ha-card>`;
}

export class PhoneAgenda {
  #root=document.createElement("section");
  #range?:ReturnType<typeof agendaWindow>;
  #week="";
  #jump="";
  #frame=0;
  #host?:HTMLElement & {requestUpdate?:()=>void};
  #calendar?:AgendaCalendar;
  #refresh?:()=>void;
  #pending?:Event;

  // HA owns the subscriptions, filtering and event updates. Extend the period
  // requested by the panel without changing FullCalendar's seven-day navigation.
  #navigate=(event:Event)=>{
    if(event===this.#pending)return;
    const detail=(event as CustomEvent).detail;
    if(detail?.view!=="listWeek" || !this.#range || !this.#host?.hasAttribute("narrow"))return;
    this.#jump=iso.format(detail.start);
    this.#range=agendaWindow(detail.start,new Date());
    Object.assign(detail,this.#range);
    this.#refresh?.();
  };

  #request(){
    this.#pending=new CustomEvent("view-changed",{detail:{view:"listWeek",...this.#range}});
    try { this.#host?.dispatchEvent(this.#pending); }
    finally { this.#pending=undefined; }
  }

  #visible(){
    const top=this.#root.getBoundingClientRect().top;
    return [...this.#root.querySelectorAll<HTMLElement>("[data-week]")].find(el=>el.getBoundingClientRect().bottom>top+1);
  }

  #scroll=()=>{
    if(this.#frame)return;
    this.#frame=requestAnimationFrame(()=>{
      this.#frame=0;
      const calendar=this.#calendar,range=this.#range;
      if(!calendar || !range || calendar.view.type!=="listWeek")return;
      const visible=this.#visible()?.dataset.week;
      if(!visible)return;
      if(visible!==this.#week){
        this.#week=visible;
        calendar.gotoDate(visible);
        this.#host?.requestUpdate?.();
      }
      const current=calendar.view.activeStart;
      const next=agendaWindow(current,new Date());
      const {scrollTop,scrollHeight,clientHeight}=this.#root;
      if((scrollTop<400 && next.start<range.start) ||
         (scrollHeight-scrollTop-clientHeight<400 && next.end>range.end)){
        this.#range=next;
        this.#request();
        this.#refresh?.();
      }
    });
  };

  update(grid:HTMLElement,calendar:AgendaCalendar,language:string|undefined,
    color:(e:Entry)=>string,time:(e:Entry)=>string,open:(info:{event:Entry})=>void,
    covers:(e:Entry,day:string)=>boolean,empty:string,refresh:()=>void){
    const host=(grid.getRootNode() as ShadowRoot).host as HTMLElement & {requestUpdate?:()=>void};
    if(!host.requestUpdate || !calendar.gotoDate || !grid.querySelector(".ha-fc-listWeek"))return this.clear();
    const root=this.#root;
    if(!this.#range){
      this.#host=host;
      this.#calendar=calendar;
      this.#refresh=refresh;
      this.#range=agendaWindow(calendar.view.activeStart,new Date());
      this.#jump=iso.format(calendar.view.activeStart);
      this.#request();
      host.addEventListener("view-changed",this.#navigate,true);
      root.dataset.mhaOwned="continuous-agenda";
      root.className="ha-fc-listWeek";
      root.tabIndex=0;
      root.onscroll=this.#scroll;
      grid.before(root);
    }
    // Preserve the top week and its pixel offset while Lit prepends or retires
    // weeks. Native navigation (including Today) explicitly resets the offset.
    const anchor=this.#visible();
    const key=this.#jump || anchor?.dataset.week;
    const offset=!this.#jump && anchor ? anchor.getBoundingClientRect().top-root.getBoundingClientRect().top : 0;
    const weeks:Date[]=[];
    for(let day=this.#range.start;day<this.#range.end;day=shift(day,7))weeks.push(day);
    const events=calendar.getEvents().sort((a,b)=>Number(b.allDay)-Number(a.allDay)||a.startStr.localeCompare(b.startStr));
    const label=new Intl.DateTimeFormat(language,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
    const short=new Intl.DateTimeFormat(language,{day:"numeric",month:"short",year:"numeric"});
    render(html`${repeat(weeks,d=>iso.format(d),week=>{
      const first=iso.format(week),last=iso.format(shift(week,6));
      const candidates=events.filter(e=>e.startStr.slice(0,10)<=last && (e.endStr||e.startStr).slice(0,10)>=first);
      const days=Array.from({length:7},(_,i)=>shift(week,i)).map(date=>{
        const day=iso.format(date);
        return {date,day,items:candidates.filter(e=>covers(e,day))};
      }).filter(d=>d.items.length);
      return html`<div data-week=${first}>
        ${!days.length?html`<div class="empty-week">${short.formatRange(week,shift(week,6))}<p>${empty}</p></div>`:
          days.map(({date,day,items})=>html`<div class="ha-fc-list-day">
            <div class="ha-fc-list-day-header" data-date=${day}>${label.format(date)}</div>
            ${items.map(event=>agendaEventCard(event,color(event),time(event),open))}
          </div>`)}
      </div>`;
    })}`,root);
    const target=root.querySelector<HTMLElement>(`[data-week="${key}"]`);
    if(target){
      if(this.#jump)this.#week=this.#jump;
      const align=()=>root.scrollTop+=target.getBoundingClientRect().top-root.getBoundingClientRect().top-offset;
      align();
      // New ha-cards project their content on the next Lit update. Account for
      // the height of events above the anchor before the first scroll event.
      const position=root.scrollTop;
      queueMicrotask(()=>{
        if(target.isConnected && root.scrollTop===position)align();
      });
    }
    this.#jump="";
  }

  clear(){
    if(!this.#range)return;
    cancelAnimationFrame(this.#frame);
    this.#frame=0;
    this.#root.onscroll=null;
    this.#root.remove();
    render(null,this.#root);
    this.#host?.removeEventListener("view-changed",this.#navigate,true);
    const view=this.#calendar?.view;
    if(view?.type==="listWeek" && this.#host?.isConnected){
      this.#host.dispatchEvent(new CustomEvent("view-changed",{detail:{view:view.type,start:view.activeStart,end:view.activeEnd}}));
    }
    this.#range=undefined;
    this.#host=undefined;
    this.#calendar=undefined;
    this.#refresh=undefined;
  }
}
