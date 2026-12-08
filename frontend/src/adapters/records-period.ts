import type {Values} from "../registry";

type Period = HTMLElement & {_pickerWrapperOpen?:boolean};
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
}
const marker="data-mha-records-period";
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
    if(!bar||!column||!toolbar||!picker||!bar.shadowRoot?.querySelector('slot[name="actionItems"]'))continue;
    const anchor=document.createComment("mha-records-period-origin");
    toolbar.before(anchor);
    const next:Binding={panel,bar,column,toolbar,picker,anchor,slot:toolbar.getAttribute("slot"),moved:false,
      attributes:new MutationObserver(()=>this.#sync(next)),closed:()=>this.#sync(next)};
    next.attributes.observe(panel,{attributes:true,attributeFilter:["narrow"]});
    next.attributes.observe(bar,{attributes:true,attributeFilter:["narrow"]});
    next.attributes.observe(toolbar,{childList:true,subtree:true});
    if(typeof ResizeObserver!=="undefined"){next.resize=new ResizeObserver(()=>this.#sync(next));next.resize.observe(bar);next.resize.observe(picker);}
    picker.addEventListener("picker-closed",next.closed);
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
  if(fit===b.moved||b.picker._pickerWrapperOpen)return;
  if(fit){
   b.toolbar.setAttribute("slot","actionItems");
   b.toolbar.setAttribute("data-mha-period-toolbar","");
   const menu=b.bar.querySelector(':scope > ha-dropdown[slot="actionItems"]');
   b.bar.insertBefore(b.toolbar,menu);
   b.bar.setAttribute(marker,"");
   b.moved=true;
  }else this.#restore(b);
 }
 #restore(b:Binding){
  if(b.moved){
   if(b.anchor.parentNode===b.column&&!b.column.querySelector(":scope > .toolbar"))b.anchor.after(b.toolbar);
   else b.toolbar.remove();
  }
  if(b.slot===null)b.toolbar.removeAttribute("slot");else b.toolbar.setAttribute("slot",b.slot);
  b.toolbar.removeAttribute("data-mha-period-toolbar");b.bar.removeAttribute(marker);b.moved=false;
 }
 #remove(b:Binding){
  b.resize?.disconnect();b.attributes.disconnect();b.picker.removeEventListener("picker-closed",b.closed);
  this.#restore(b);b.anchor.remove();this.#bindings.delete(b.panel);
 }
 clear(){for(const b of this.#bindings.values())this.#remove(b);}
}
