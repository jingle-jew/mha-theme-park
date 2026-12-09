import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

type Entry = { when: number };
type Renderer = HTMLElement & { entries?: readonly Entry[] };
type Row = HTMLElement & { item?: Entry };
type Scroller = HTMLElement & { layoutComplete?: Promise<void> };
type Logbook = HTMLElement & { time?: {range?: readonly Date[]; recent?: number}; entityIds?: readonly string[]; deviceIds?: readonly string[]; stateFilter?: readonly string[] };
type Position = { visual: number; layout: number };
type Active = { item: Entry; fade?: Animation; slide?: Animation };
type Held = { item: Entry; translate: string; opacity: string; translatePriority: string; opacityPriority: string };
type Batch = { items: Set<Entry>; origins: Map<Entry,number>; deadline: number; ready: boolean; stable: number; signature: string; revision: number; watched?: Scroller };
type State = {
  entries?: readonly Entry[]; scope: string; since: number; active: Map<Row,Active>;
  positions: Map<Entry,Position>; held: Map<Row,Held>; batch?: Batch; scroll?: number;
  observer: MutationObserver;
};
const scopeOf = (host: Renderer): string => {
  const parent=acrossShadow(host,"ha-logbook") as Logbook|null;
  return JSON.stringify([parent?.time?.range?.map(d=>d.getTime()),parent?.time?.recent,parent?.entityIds,parent?.deviceIds,parent?.stateFilter]);
};
const visible = (a: DOMRect,b: DOMRect): boolean =>
  a.width>0&&a.height>0&&a.bottom>Math.max(0,b.top)&&a.top<Math.min(innerHeight,b.bottom)&&a.right>Math.max(0,b.left)&&a.left<Math.min(innerWidth,b.right);
const translationY = (row:Row):number => {
  const translate=getComputedStyle(row).translate.split(/\s+/);
  return parseFloat(translate[1]??"0")||0;
};
const cancel=(active:Active):void=>{active.fade?.cancel();active.slide?.cancel();};

/** Hold the previous visual positions while Lit measures its new layout.
 * Animate only inner rows, leaving virtualizer wrappers and sizing intact. */
export class ActivityFade {
  #states=new Map<Renderer,State>();
  #frame=0;
  #duration=160;
  #reduced=matchMedia("(prefers-reduced-motion: reduce)");
  #restore(row:Row,held:Held):void {
    for(const [key,value,priority] of [["translate",held.translate,held.translatePriority],["opacity",held.opacity,held.opacityPriority]]){
      if(value)row.style.setProperty(key!,value,priority);else row.style.removeProperty(key!);
    }
  }
  #release(state:State):void {
    for(const [row,held] of state.held)this.#restore(row,held);
    state.held.clear();state.batch=undefined;
  }
  #reset(state:State):void {
    this.#release(state);
    for(const active of state.active.values())cancel(active);
    state.active.clear();state.positions.clear();
  }
  #hold(state:State,row:Row,item:Entry):void {
    if(state.held.has(row))return;
    state.held.set(row,{item,translate:row.style.getPropertyValue("translate"),opacity:row.style.getPropertyValue("opacity"),
      translatePriority:row.style.getPropertyPriority("translate"),opacityPriority:row.style.getPropertyPriority("opacity")});
  }
  #drop(host:Renderer,state:State):void {
    state.observer.disconnect();this.#reset(state);this.#states.delete(host);
  }
  apply(hosts:ReadonlySet<HTMLElement>,values:Values,activityPage:boolean):void {
    if(!activityPage||values["animations.newActivity"]!==true||this.#reduced.matches){this.clear();return;}
    this.#duration=Math.max(50,Math.min(500,Number(values["animations.duration"])||160));
    const targets=new Set<Renderer>();
    for(const host of hosts as ReadonlySet<Renderer>){
      if(!host.isConnected||!host.shadowRoot||!acrossShadow(host,"ha-panel-logbook")||acrossShadow(host,"ha-dialog,ha-bottom-sheet,hui-card"))continue;
      targets.add(host);
      if(!this.#states.has(host)){
        // Child insertion and wrapper repositioning may occur after the
        // animation-frame callback but before paint. Compensate in that
        // mutation checkpoint too; ignore our own inner-row style writes.
        const observer=new MutationObserver(records=>{
          if(records.some(r=>r.type==="childList"||(r.target instanceof HTMLElement&&r.target.classList.contains("entry-container")))){
            const state=this.#states.get(host);if(state&&host.isConnected)this.#sample(host,state,false);
          }
        });
        observer.observe(host.shadowRoot,{childList:true,subtree:true,attributes:true,attributeFilter:["style"]});
        this.#states.set(host,{entries:host.entries,scope:scopeOf(host),since:Date.now()/1000,active:new Map(),positions:new Map(),held:new Map(),observer});
      }
    }
    for(const [host,state] of this.#states)if(!targets.has(host))this.#drop(host,state);
    if(this.#states.size&&!this.#frame)this.#frame=requestAnimationFrame(this.#tick);
    else if(!this.#states.size&&this.#frame){cancelAnimationFrame(this.#frame);this.#frame=0;}
  }
  #sample(host:Renderer,state:State,frame:boolean):void {
    if(this.#reduced.matches){this.#reset(state);return;}
    const now=performance.now();
    const scroller=host.shadowRoot?.querySelector<Scroller>("lit-virtualizer")??host.shadowRoot?.querySelector<Scroller>(".container");
    const scroll=scroller?.scrollTop;
    const current=host.entries;
    // Only actual user movement away from the live top should cancel the
    // effect; a virtualizer's small scroll correction during a batch is not
    // a fresh historical scroll.
    const scrolled=state.scroll!==undefined&&scroll!==undefined&&Math.abs(scroll-state.scroll)>1&&(!state.batch||scroll>8);
    state.scroll=scroll;
    if(scrolled)this.#reset(state);
    if(current!==state.entries){
      const previous=state.entries,scope=scopeOf(host);
      if(scope!==state.scope||!previous?.length||!current?.length){this.#reset(state);state.since=Date.now()/1000;}
      else{
        const firstOld=current.indexOf(previous[0]!);
        if(firstOld<0){this.#reset(state);state.since=Date.now()/1000;}
        else if(!scrolled&&(scroll??0)<=8){
          const added=current.slice(0,firstOld).filter(item=>item.when>=previous[0]!.when&&item.when>=state.since&&!previous.includes(item));
          if(added.length){
            const origins=new Map([...state.positions].map(([item,pos])=>[item,pos.visual]));
            const batch=state.batch??{items:new Set<Entry>(),origins,deadline:now+120,ready:false,stable:0,signature:"",revision:0};
            for(const item of added)batch.items.add(item);
            batch.deadline=now+120;batch.ready=false;batch.stable=0;batch.signature="";batch.revision++;batch.watched=undefined;
            state.batch=batch;
          }
        }
      }
      state.entries=current;state.scope=scope;
    }
    for(const [row,held] of state.held)if(!row.isConnected||row.item!==held.item){this.#restore(row,held);state.held.delete(row);}
    for(const [row,active] of state.active){
      if(!row.isConnected||row.item!==active.item){cancel(active);state.active.delete(row);continue;}
      for(const key of ["fade","slide"] as const){
        const animation=active[key];
        if(animation&&(animation.playState==="finished"||animation.playState==="idle")){animation.cancel();delete active[key];}
      }
      if(!active.fade&&!active.slide)state.active.delete(row);
    }
    if(!scroller){this.#release(state);state.positions.clear();return;}
    const batch=state.batch;
    if(batch&&batch.watched!==scroller){
      batch.watched=scroller;
      const revision=batch.revision;
      // layoutComplete is optional on older HA implementations. The bounded
      // stable-frame fallback also covers a promise requested after resize.
      const complete=scroller.layoutComplete;
      if(complete)void complete.then(()=>{if(state.batch===batch&&batch.revision===revision)batch.ready=true;},()=>{});
      else batch.ready=true;
    }
    const bounds=scroller.getBoundingClientRect();
    const rows=[...host.shadowRoot!.querySelectorAll<Row>("ha-logbook-entry")].flatMap(row=>{
      const item=row.item;if(!item)return [];
      const rect=row.getBoundingClientRect(),visual=rect.top-bounds.top;
      const layout=visual-(state.held.has(row)||state.active.get(row)?.slide?translationY(row):0);
      return [{row,item,visual,layout,height:rect.height,visible:visible(rect,bounds)}];
    });
    if(batch){
      const signature=rows.map(r=>[r.item.when,Math.round(r.layout*2),Math.round(r.height*2)].join(":")).join("|");
      if(signature!==batch.signature){batch.signature=signature;batch.stable=0;}
      else if(frame)batch.stable++;
      const renderedNew=rows.some(r=>batch.items.has(r.item));
      const finish=frame&&((renderedNew&&batch.ready&&batch.stable>=1)||(now>=batch.deadline));
      if(!finish){
        for(const {row,item,layout} of rows){
          if(batch.items.has(item)){
            this.#hold(state,row,item);row.style.setProperty("opacity","0");
          }else if(batch.origins.has(item)){
            this.#hold(state,row,item);
            const active=state.active.get(row);active?.slide?.cancel();if(active)delete active.slide;
            row.style.setProperty("translate",`0px ${batch.origins.get(item)!-layout}px`);
          }
        }
        return;
      }
      // Capture final geometry before releasing the holds, then start both
      // animations in the same rendering opportunity.
      this.#release(state);
      for(const {row,item,layout,height,visible:onscreen} of rows){
        const origin=batch.origins.get(item);
        let active=state.active.get(row);
        const activate=()=>active??(active={item},state.active.set(row,active),active);
        if(origin!==undefined&&Math.abs(origin-layout)>0.5){
          active?.slide?.cancel();
          activate().slide=row.animate([{translate:`0px ${origin-layout}px`},{translate:"0px 0px"}],{duration:this.#duration,easing:"ease-out"});
        }
        if(batch.items.has(item)&&onscreen){
          active?.fade?.cancel();
          const keyframes:Keyframe[]=[{opacity:0},{opacity:1}];
          // Reveal only the space made available by the old leading row.
          // This keeps the new row from painting over an existing one.
          const boundary=rows.find(r=>batch.origins.has(r.item));
          if(boundary){
            const start=batch.origins.get(boundary.item)!;
            const end=boundary.layout;
            if(end>start&&layout+height>start){
              keyframes[0]!.clipPath=`inset(-16px -16px ${Math.max(0,layout+height-start)}px -16px)`;
              keyframes[1]!.clipPath=`inset(-16px -16px ${layout+height-end}px -16px)`;
            }
          }
          activate().fade=row.animate(keyframes,{duration:this.#duration,easing:"ease-out"});
        }
      }
      state.positions=new Map(rows.filter(r=>r.visible||batch.origins.has(r.item)).map(r=>[r.item,{visual:batch.origins.get(r.item)??r.layout,layout:r.layout}]));
      return;
    }
    state.positions=new Map(rows.filter(r=>r.visible).map(r=>[r.item,{visual:r.visual,layout:r.layout}]));
  }
  #tick=():void=>{
    this.#frame=0;
    if(this.#reduced.matches){this.clear();return;}
    for(const [host,state] of this.#states){
      if(!host.isConnected){this.#drop(host,state);continue;}
      this.#sample(host,state,true);
    }
    if(this.#states.size)this.#frame=requestAnimationFrame(this.#tick);
  };
  clear():void {
    if(this.#frame)cancelAnimationFrame(this.#frame);this.#frame=0;
    for(const [host,state] of this.#states)this.#drop(host,state);
  }
}
