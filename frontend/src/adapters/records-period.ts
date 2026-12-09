import type {Values} from "../registry";

type Period = HTMLElement & {_pickerWrapperOpen?:boolean};
type Sources = HTMLElement & {label?:string;path?:string;count?:number;disabled?:boolean;active?:boolean;updateComplete?:Promise<unknown>};
type RecordsPanel = HTMLElement & {_showSources?:boolean;updateComplete?:Promise<unknown>};
interface Binding {
 panel:HTMLElement;
 bar:HTMLElement;
 column:HTMLElement;
 toolbar:HTMLElement;
 picker:Period;
 anchor:Comment;
 slot:string|null;
 moved:boolean;
 resize?:ResizeObserver;
 attributes:MutationObserver;
 closed:()=>void;
 main:HTMLElement;
 sourcePane?:Sources;
 sourceTrigger?:Sources;
 sourceObserver?:MutationObserver;
 initialSources:boolean;
 outside:(event:MouseEvent)=>void;
 escape:(event:KeyboardEvent)=>void;
 sourceChanged:()=>void;
}
const marker="data-mha-records-period";
const floating="data-mha-sources-floating";
const trigger="data-mha-sources-trigger";
const overlay=(event:Event)=>event.composedPath().some(node=>node instanceof Element&&node.matches("wa-popover,wa-dialog,ha-dialog,ha-adaptive-dialog,ha-bottom-sheet"));
const enabled=(panel:HTMLElement,values:Values)=>values[panel.localName==="ha-panel-history"?"native.history":"native.activity"]===true;

/** Move the entire static toolbar, not its children: Lit's conditional
 * Sources chip uses the date element as an end boundary for its ChildPart.
 * Keeping the toolbar subtree intact preserves native property/event bindings. */
export class RecordsPeriod {
 #bindings=new Map<HTMLElement,Binding>();
 apply(panels:ReadonlySet<HTMLElement>,values:Values){
  for(const [panel,b] of this.#bindings){
   if(!panels.has(panel)||!panel.isConnected||!enabled(panel,values)||!b.column.isConnected||!b.bar.isConnected||
      !b.anchor.isConnected||(b.moved?b.toolbar.parentElement!==b.bar:b.toolbar.parentElement!==b.column)||
      b.toolbar.querySelector("ha-date-range-nav")!==b.picker||
      (b.moved&&!!b.column.querySelector(":scope > .toolbar")))this.#remove(b);
  }
  for(const panel of panels){
   if(!enabled(panel,values)||!panel.isConnected)continue;
   let b=this.#bindings.get(panel);
   if(!b){
    const bar=panel.shadowRoot?.querySelector<HTMLElement>("ha-top-app-bar-fixed");
    const column=bar?.querySelector<HTMLElement>(".content-column");
    const toolbar=column?.querySelector<HTMLElement>(":scope > .toolbar");
    const picker=toolbar?.querySelector<Period>("ha-date-range-nav");
    const main=column?.parentElement;
    if(!bar||!column||!toolbar||!picker||!main?.matches(".main")||!bar.shadowRoot?.querySelector('slot[name="actionItems"]'))continue;
    const anchor=document.createComment("mha-records-period-origin");
    toolbar.before(anchor);
    const next:Binding={panel,bar,column,toolbar,picker,anchor,main,slot:toolbar.getAttribute("slot"),moved:false,initialSources:true,
      attributes:new MutationObserver(()=>this.#sync(next)),closed:()=>this.#sync(next),
      outside:event=>{if(next.sourcePane&&!event.composedPath().includes(next.sourcePane)&&!event.composedPath().includes(next.sourceTrigger!)&&!overlay(event))this.#closeSources(next);},
      escape:event=>{if(event.key==="Escape"&&!event.defaultPrevented&&next.sourcePane&&!overlay(event)){event.preventDefault();this.#closeSources(next,true);}},
      sourceChanged:()=>{void Promise.resolve((panel as RecordsPanel).updateComplete).then(()=>{if(this.#bindings.get(panel)===next)this.#syncSources(next);});}};
    next.attributes.observe(panel,{attributes:true,attributeFilter:["narrow"]});
    next.attributes.observe(bar,{attributes:true,attributeFilter:["narrow"]});
    next.attributes.observe(toolbar,{childList:true,subtree:true});
    next.attributes.observe(main,{childList:true});
    if(typeof ResizeObserver!=="undefined"){next.resize=new ResizeObserver(()=>this.#sync(next));next.resize.observe(bar);next.resize.observe(picker);next.resize.observe(main);}
    picker.addEventListener("picker-closed",next.closed);
    document.addEventListener("click",next.outside,true);document.addEventListener("keydown",next.escape);
    panel.addEventListener("value-changed",next.sourceChanged);panel.addEventListener("source-filters-changed",next.sourceChanged);
    this.#bindings.set(panel,next);b=next;
   }
   this.#sync(b);
  }
 }
 #sync(b:Binding){
  if(!b.panel.isConnected||!b.anchor.isConnected||!b.bar.isConnected)return;
  const width=[...b.toolbar.children].reduce((sum,child)=>sum+child.getBoundingClientRect().width+12,0);
  const fit=!b.panel.hasAttribute("narrow")&&!b.bar.hasAttribute("narrow")&&
    b.bar.clientWidth>=Math.max(650,width+280)&&window.innerWidth>870;
  if(fit!==b.moved&&!b.picker._pickerWrapperOpen){
   if(fit){
   b.toolbar.setAttribute("slot","actionItems");
   b.toolbar.setAttribute("data-mha-period-toolbar","");
   const menu=b.bar.querySelector(':scope > ha-dropdown[slot="actionItems"]');
   b.bar.insertBefore(b.toolbar,menu);
   b.bar.setAttribute(marker,"");
   b.moved=true;
   }else this.#restore(b);
  }
  this.#syncSources(b);
 }
 #syncSources(b:Binding){
  const pane=b.main.querySelector<Sources>(":scope > ha-filter-pane:not([narrow])");
  if(!b.moved||b.panel.hasAttribute("narrow")||b.bar.hasAttribute("narrow")||!pane){this.#clearSources(b);return;}
  if(b.initialSources){
   b.initialSources=false;
   // Native desktop pages open the column by default. A floating filter is
   // initially closed unless the page explicitly requested its opening.
   if("_showSources" in b.panel&&(b.panel as RecordsPanel)._showSources===undefined){
    pane.dispatchEvent(new CustomEvent("close-filter-pane",{bubbles:true,composed:true}));return;
   }
  }
  if(b.sourcePane!==pane){
   this.#clearSources(b);b.sourcePane=pane;
   const chip=document.createElement("ha-filter-pane-chip") as Sources;
   chip.setAttribute(trigger,"");chip.active=true;
   chip.addEventListener("click",()=>this.#closeSources(b,true));
   // Prepend before Lit's conditional part; never move its boundary nodes.
   b.toolbar.prepend(chip);b.sourceTrigger=chip;
   pane.setAttribute(floating,"");b.resize?.observe(chip);b.resize?.observe(pane);
   const watch=()=>{if(b.sourcePane!==pane||!pane.shadowRoot)return;
    b.sourceObserver=new MutationObserver(()=>this.#syncSources(b));
    b.sourceObserver.observe(pane.shadowRoot,{childList:true,subtree:true});};
   if(pane.shadowRoot)watch();else void pane.updateComplete?.then(watch);
  }
  const chip=b.sourceTrigger!;
  for(const key of ["label","path","disabled"] as const)if(chip[key]!==pane[key])Object.assign(chip,{[key]:pane[key]});
  const main=b.main.getBoundingClientRect(),anchor=chip.getBoundingClientRect();
  const width=Math.min(400,main.width);
  const left=Math.round(Math.max(0,Math.min(main.width-width,anchor.left-main.left)));
  const pos=`${left}px`;
  if(pane.style.getPropertyValue("--mha-sources-left")!==pos)pane.style.setProperty("--mha-sources-left",pos);
 }
 #closeSources(b:Binding,focus=false){
  const pane=b.sourcePane;if(!pane)return;
  pane.dispatchEvent(new CustomEvent("close-filter-pane",{bubbles:true,composed:true}));
  if(focus)requestAnimationFrame(()=>{
   const chip=b.toolbar.querySelector<HTMLElement>(`ha-filter-pane-chip:not([${trigger}])`);
   const assist=chip?.shadowRoot?.querySelector<HTMLElement>("ha-assist-chip");
   (assist?.shadowRoot?.querySelector<HTMLElement>("button,[tabindex]")??assist??chip)?.focus();
  });
 }
 #clearSources(b:Binding){
  b.sourceObserver?.disconnect();b.sourceObserver=undefined;
  if(b.sourcePane){b.resize?.unobserve(b.sourcePane);b.sourcePane.removeAttribute(floating);b.sourcePane.style.removeProperty("--mha-sources-left");}
  if(b.sourceTrigger){b.resize?.unobserve(b.sourceTrigger);b.sourceTrigger.remove();}
  b.sourcePane=undefined;b.sourceTrigger=undefined;
 }
 #restore(b:Binding){
  this.#clearSources(b);
  if(b.moved){
   if(b.anchor.parentNode===b.column&&!b.column.querySelector(":scope > .toolbar"))b.anchor.after(b.toolbar);
   else b.toolbar.remove();
  }
  if(b.slot===null)b.toolbar.removeAttribute("slot");else b.toolbar.setAttribute("slot",b.slot);
  b.toolbar.removeAttribute("data-mha-period-toolbar");b.bar.removeAttribute(marker);b.moved=false;
 }
 #remove(b:Binding){
  b.resize?.disconnect();b.attributes.disconnect();b.picker.removeEventListener("picker-closed",b.closed);
  document.removeEventListener("click",b.outside,true);document.removeEventListener("keydown",b.escape);
  b.panel.removeEventListener("value-changed",b.sourceChanged);b.panel.removeEventListener("source-filters-changed",b.sourceChanged);
  this.#restore(b);b.anchor.remove();this.#bindings.delete(b.panel);
 }
 clear(){for(const b of this.#bindings.values())this.#remove(b);}
}
