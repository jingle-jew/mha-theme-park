import { html, render } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { headerTextOn } from "./header";

export interface CalendarEntry {
  startStr:string; endStr:string; allDay:boolean; title:string; color?:string;
  extendedProps:{calendar:string};
}

// FullCalendar has already converted these ISO strings to the calendar's wall time.
function minute(iso:string) {
  return Number(iso.slice(11,13))*60+Number(iso.slice(14,16));
}

export function timedLayout<T extends Pick<CalendarEntry,"startStr"|"endStr"|"allDay">>(day:string,events:T[]) {
  const slots=events.flatMap(event=>{
    const {startStr,endStr}=event;
    if(event.allDay || startStr.slice(0,10)>day || (endStr||startStr).slice(0,10)<day)return [];
    const start=startStr.slice(0,10)<day ? 0 : minute(startStr);
    const end=!endStr ? Math.min(1440,start+60) : endStr.slice(0,10)>day ? 1440 : minute(endStr);
    return end>start ? [{event,start,end,lane:0,width:1}] : [];
  }).sort((a,b)=>a.start-b.start || b.end-a.end);

  // Keep a common column width across each connected group of overlaps.
  let groupStart=0, groupEnd=0;
  const ends:number[]=[];
  const finish=(index:number)=>{
    for(let i=groupStart;i<index;i++)slots[i]!.width=ends.length;
    groupStart=index;
    ends.length=0;
  };
  slots.forEach((slot,i)=>{
    if(slot.start>=groupEnd)finish(i);
    const free=ends.findIndex(end=>end<=slot.start);
    slot.lane=free===-1 ? ends.length : free;
    ends[slot.lane]=slot.end;
    groupEnd=Math.max(groupEnd,slot.end);
  });
  finish(slots.length);
  return slots;
}

const hourHeight=68;
const percent=(minutes:number)=>minutes/1440*100+"%";
const hourLabels=Array.from({length:25},(_,i)=>i);

export class PhoneTimeGrid {
  #root=document.createElement("section");
  #period="";
  #timer?:number;

  clear() {
    this.#root.remove();
    this.#period="";
    window.clearInterval(this.#timer);
    this.#timer=undefined;
  }

  update(grid:HTMLElement,view:string,events:CalendarEntry[],language:string|undefined,
    color:(event:CalendarEntry)=>string,open:(info:{event:CalendarEntry})=>void,refresh:()=>void) {
    const week=view==="dayGridWeek";
    const days=[...grid.querySelectorAll<HTMLElement>(`.ha-fc-${view} [role=cell][data-date]`)].map(e=>e.dataset.date!);
    if(days.length!==(week?7:1))return this.clear();
    const now=new Date();
    const today=new Intl.DateTimeFormat("sv-SE").format(now);
    const minutes=now.getHours()*60+now.getMinutes();
    const clock=new Intl.DateTimeFormat(language,{hour:"2-digit",minute:"2-digit"});
    const weekday=new Intl.DateTimeFormat(language,{weekday:week?"short":"long"});
    const root=this.#root;
    const period=view+days[0];
    root.dataset.mhaOwned="time-grid";
    root.dataset.mode=week?"week":"day";
    root.style.setProperty("--days",String(days.length));
    root.style.setProperty("--hour",hourHeight+"px");

    const card=(event:CalendarEntry,position:Record<string,string>={})=>{
      const paint=color(event);
      const when=event.allDay?"":[event.startStr,event.endStr].filter(Boolean).map(s=>clock.format(new Date(s))).join(" – ");
      const label=[event.title,when].filter(Boolean).join(" · ");
      return html`<button type="button" title=${label} aria-label=${label}
        style=${styleMap({...position,backgroundColor:paint,color:headerTextOn(paint)??"var(--primary-text-color)"})}
        @click=${()=>open({event})}><span>${event.title}</span>${when&&!week?html`<small>${when}</small>`:""}</button>`;
    };
    render(html`
      <div class="dates">${days.map(day=>{
        const date=new Date(day+"T12:00:00");
        const full=events.filter(e=>e.allDay && e.startStr.slice(0,10)<=day &&
          (e.endStr ? day<e.endStr.slice(0,10) : e.startStr.slice(0,10)===day));
        return html`<div class="date" data-date=${day} style=${styleMap({"--tint":full[0]?color(full[0]):"transparent"})}>
          <time datetime=${day} aria-current=${day===today?"date":"false"}>
            ${weekday.format(date)} <b>${date.getDate()}</b>
          </time>
          ${full.map(event=>card(event))}
        </div>`;
      })}</div>
      <div class="hours" tabindex="0">
        <div class="timeline">
          ${hourLabels.filter(hour=>!days.includes(today)||Math.abs(minutes-hour*60)>16).map(hour=>html`<span class="tick" style=${styleMap({top:hour*hourHeight+"px"})}>${hour%24}</span>`)}
          ${days.map(day=>html`<div class="slots" data-date=${day}>
            ${timedLayout(day,events).map(({event,start,end,lane,width})=>card(event,{
              top:percent(start),height:percent(end-start),
              insetInlineStart:lane*100/width+"%",width:100/width+"%"
            }))}
            ${day===today?html`<div class="now" style=${styleMap({top:percent(minutes)})}></div>`:""}
          </div>`)}
          ${days.includes(today)?html`<span class="stamp" style=${styleMap({top:percent(minutes)})}>${clock.format(now)}</span>`:""}
        </div>
      </div>`,root);
    if(!root.isConnected)grid.after(root);
    if(period!==this.#period){
      this.#period=period;
      const hours=root.querySelector<HTMLElement>(".hours")!;
      hours.scrollTop=days.includes(today) ? minutes*hourHeight/60-hours.clientHeight*.4 : hourHeight*7;
    }
    if(!this.#timer)this.#timer=window.setInterval(refresh,30_000);
  }
}
