import type { Values } from "../registry";
import type { Hass } from "../ha";
import { MaintenancePanel } from "./settings-maintenance";

type Kind="repairs"|"updates";
type Icon=HTMLElement & {icon?:string};
type Card={kind:Kind;card:HTMLElement;title:HTMLElement;link:HTMLAnchorElement;body:HTMLElement;native:HTMLElement;maintenance?:MaintenancePanel;icon:HTMLElement;button:HTMLButtonElement;originalId:string|null;originalInert:boolean;key:string;open:boolean;animation?:Animation;labelObserver?:MutationObserver;language:string};
const rules=`
  .dashboard-alerts[data-mha-alert-group] {position:relative;gap:0!important;isolation:isolate}
  .dashboard-alerts[data-mha-alert-group] > [data-mha-alert-surface] {position:absolute!important;inset:0;pointer-events:none;z-index:0}
  .dashboard-alerts[data-mha-alert-group] > ha-card[data-mha-alert] {
    position:relative;z-index:1;background:transparent!important;box-shadow:none!important;
    backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border:0!important;
    border-radius:0!important;transition:none!important;
  }
  .dashboard-alerts[data-mha-alert-group] > ha-card[data-mha-alert=updates] {border-top:1px solid var(--divider-color)!important}
  [data-mha-alert-original] {display:none!important}
  [data-mha-maintenance-status],[data-mha-update-status] {padding:8px 16px;color:var(--secondary-text-color);font-size:var(--ha-font-size-s,12px);overflow-wrap:anywhere}
  [data-mha-maintenance-status]:empty,[data-mha-update-status]:empty {display:none}
  [data-mha-update-row] + [data-mha-update-row] {border-top:1px solid var(--divider-color)}
  [data-mha-update-actions] {display:flex;justify-content:flex-end;gap:8px;padding:0 16px 12px;flex-wrap:wrap}
  [data-mha-update-actions] button {
    font:inherit;font-weight:500;border:0;border-radius:var(--ha-button-border-radius,var(--ha-border-radius-pill,999px));
    min-height:36px;padding:0 14px;cursor:pointer;background:transparent;color:var(--primary-color)
  }
  [data-mha-update-actions] button[data-mha-update-install] {background:var(--primary-color);color:var(--text-primary-color,white)}
  [data-mha-update-actions] button:disabled {opacity:.45;cursor:default}
  [data-mha-update-actions] button:focus-visible {outline:2px solid var(--primary-color);outline-offset:2px}
  .dashboard-alert-card[data-mha-alert] > .dashboard-alert-title {
    display:flex;align-items:center;gap:8px;padding:12px 16px;min-height:40px;
    box-sizing:content-box;font-size:var(--ha-font-size-m,14px);
  }
  .dashboard-alert-card[data-mha-alert] > .dashboard-alert-title > a {
    display:flex;align-items:center;gap:16px;flex:1;min-width:0;min-height:40px;
  }
  .dashboard-alert-card[data-mha-alert] > .dashboard-alert-title > a > ha-icon-next {display:none!important}
  [data-mha-alert-icon] {
    display:grid;place-items:center;flex:none;width:40px;height:40px;
    border-radius:var(--ha-border-radius-circle,50%);
    background:color-mix(in srgb,var(--accent-color,var(--primary-color)) 18%,transparent);
    color:var(--accent-color,var(--primary-color));
  }
  [data-mha-alert-icon] ha-icon {width:24px;height:24px;--mdc-icon-size:24px}
  button[data-mha-alert-toggle] {
    display:grid;place-items:center;flex:none;width:40px;height:40px;padding:0;
    border:0;border-radius:50%;background:none;color:var(--secondary-text-color);
    cursor:pointer;touch-action:manipulation;
  }
  button[data-mha-alert-toggle]:hover {background:color-mix(in srgb,currentColor 10%,transparent)}
  button[data-mha-alert-toggle]:focus-visible {outline:2px solid var(--primary-color);outline-offset:2px}
  button[data-mha-alert-toggle] ha-icon {width:24px;height:24px;--mdc-icon-size:24px;transition:transform 200ms ease}
  button[data-mha-alert-toggle][aria-expanded=true] ha-icon {transform:rotate(180deg)}
  [data-mha-alert-content] {display:block;box-sizing:border-box}
  [data-mha-alert-content][data-mha-alert-closed] {display:none!important}
  [data-mha-alert-content][data-mha-alert-moving] {overflow:hidden!important}
  @media(prefers-reduced-motion:reduce){button[data-mha-alert-toggle] ha-icon{transition:none}}
`;
const paths:Record<Kind,string>={repairs:"mdi:wrench",updates:"mdi:update"};
const storageKey=(user:string,kind:Kind)=>"mha-theme-park:settings-alerts:"+user+":"+kind;
function owned(tag:string){const el=document.createElement(tag);el.dataset.mhaOwned="";return el;}
function icon(name:string){const el=owned("ha-icon") as Icon;el.icon=name;el.setAttribute("aria-hidden","true");return el;}

/** Never move or replace HA's Lit-managed list or anchor. Only inject owned
 * siblings and reversible attributes; each alert retains its native actions. */
export class SettingsAlerts {
  #cards=new Map<HTMLElement,Card>();
  #styles=new Map<ShadowRoot,HTMLStyleElement>();
  #groups=new Map<HTMLElement,HTMLElement>();
  #memory=new Map<string,boolean>();
  #duration=220;
  #serial=0;

  apply(hosts:ReadonlySet<HTMLElement>,values:Values,user:string,language:string,hass?:Hass):number{
    if(values["native.collapsibleAlerts"]!==true){this.clear();return 0;}
    this.#duration=typeof values["animations.duration"]==="number"?Math.max(50,Math.min(500,values["animations.duration"])):220;
    const roots=new Set<ShadowRoot>(),live=new Set<HTMLElement>();
    for(const host of hosts){
      const root=host.shadowRoot;
      if(!host.isConnected||host.localName!=="ha-config-dashboard"||!root)continue;
      roots.add(root);
      for(const card of root.querySelectorAll<HTMLElement>(".dashboard-alerts > ha-card.dashboard-alert-card")){
        const title=card.querySelector<HTMLElement>(":scope > .dashboard-alert-title");
        const link=title?.querySelector<HTMLAnchorElement>(":scope > a[href]");
        const href=link?.getAttribute("href")?.split(/[?#]/)[0];
        const kind=href==="/config/repairs"?"repairs":href==="/config/updates"?"updates":undefined;
        const native=kind?card.querySelector<HTMLElement>(":scope > ha-config-"+kind):null;
        if(!title||!link||!kind||!native)continue;
        live.add(card);
        const key=storageKey(user,kind);
        let entry=this.#cards.get(card);
        if(entry&&(entry.title!==title||entry.link!==link||entry.native!==native||entry.key!==key||entry.button.parentElement!==title||entry.icon.parentElement!==link||!!entry.maintenance!==!!hass)){
          this.#remove(entry);entry=undefined;
        }
        if(!entry){
          const maintenance=hass?new MaintenancePanel(kind,host,native,hass):undefined;
          const body=maintenance?.element??native;
          if(maintenance){native.dataset.mhaAlertOriginal="";native.after(body);}
          const circle=owned("span");circle.dataset.mhaAlertIcon="";circle.setAttribute("aria-hidden","true");circle.append(icon(paths[kind]));
          const button=owned("button") as HTMLButtonElement;
          button.type="button";button.dataset.mhaAlertToggle="";button.append(icon("mdi:chevron-down"));
          const originalId=body.getAttribute("id");
          if(!originalId)body.id="mha-alert-content-"+(++this.#serial);
          button.setAttribute("aria-controls",body.id);
          const originalInert=body.inert;
          entry={kind,card,title,link,body,native,maintenance,icon:circle,button,key,originalId,originalInert,open:this.#read(key),language};
          const mounted=entry;
          button.addEventListener("click",()=>{
            mounted.open=!mounted.open;this.#memory.set(key,mounted.open);
            try{localStorage.setItem(key,mounted.open?"1":"0");}catch{/* blocked storage: keep in memory */}
            this.#render(mounted,true);
          });
          card.dataset.mhaAlert=kind;body.dataset.mhaAlertContent="";
          link.prepend(circle);title.append(button);
          mounted.labelObserver=new MutationObserver(()=>this.#label(mounted));
          mounted.labelObserver.observe(link,{childList:true,subtree:true,characterData:true});
          this.#cards.set(card,entry);
          this.#render(entry,false);
        }
        entry.language=language;this.#label(entry);
        if(hass)entry.maintenance?.update(hass);
      }
      if(!this.#styles.has(root)){
        const style=owned("style") as HTMLStyleElement;style.textContent=rules;
        root.append(style);this.#styles.set(root,style);
      }
    }
    for(const entry of this.#cards.values())if(!live.has(entry.card))this.#remove(entry);
    const groups=new Set<HTMLElement>();
    for(const entry of this.#cards.values()){
      const parent=entry.card.parentElement;
      if(!parent||!parent.matches(".dashboard-alerts")||parent.querySelectorAll(":scope > ha-card[data-mha-alert]").length!==2)continue;
      groups.add(parent);
      if(!this.#groups.has(parent)){
        const surface=owned("ha-card");surface.dataset.mhaAlertSurface="";surface.setAttribute("aria-hidden","true");surface.setAttribute("outlined","");
        parent.dataset.mhaAlertGroup="";parent.prepend(surface);this.#groups.set(parent,surface);
      }
    }
    for(const [parent,surface] of this.#groups)if(!groups.has(parent)){surface.remove();delete parent.dataset.mhaAlertGroup;this.#groups.delete(parent);}
    for(const [root,style] of this.#styles)if(!roots.has(root)){style.remove();this.#styles.delete(root);}
    return this.#cards.size;
  }

  #read(key:string){
    if(this.#memory.has(key))return this.#memory.get(key)!;
    try{return localStorage.getItem(key)==="1";}catch{return false;}
  }

  #label(entry:Card){
    const label=Array.from(entry.link.childNodes).filter(node=>node.nodeType===Node.TEXT_NODE||node instanceof Element&&!node.matches("[data-mha-owned],ha-icon-next")).map(node=>node.textContent??"").join("").trim()||entry.kind;
    const fr=entry.language.toLowerCase().startsWith("fr");
    const accessible=(fr?"Afficher ou masquer : ":"Show or hide: ")+label;
    if(entry.button.getAttribute("aria-label")!==accessible)entry.button.setAttribute("aria-label",accessible);
    entry.button.title=accessible;
  }

  #render(entry:Card,motion:boolean){
    const {body,button,open}=entry;
    const from=body.getBoundingClientRect().height;
    entry.animation?.cancel();entry.animation=undefined;
    button.setAttribute("aria-expanded",String(open));
    if(!open&&(body.matches(":focus-within")||body.getRootNode() instanceof ShadowRoot&&(body.getRootNode() as ShadowRoot).activeElement===body))button.focus({preventScroll:true});
    body.inert=!open||entry.originalInert;
    delete body.dataset.mhaAlertClosed;
    delete body.dataset.mhaAlertMoving;
    entry.maintenance?.setOpen(open);
    const to=open?body.getBoundingClientRect().height:0;
    const settle=()=>{
      delete body.dataset.mhaAlertMoving;
      if(!entry.open)body.dataset.mhaAlertClosed="";
      else delete body.dataset.mhaAlertClosed;
    };
    if(!motion||matchMedia("(prefers-reduced-motion: reduce)").matches||Math.abs(from-to)<1||typeof body.animate!=="function"){settle();return;}
    body.dataset.mhaAlertMoving="";
    try{
      const animation=body.animate([{height:from+"px"},{height:to+"px"}],{duration:this.#duration,easing:"cubic-bezier(.2,.75,.25,1)",fill:"both"});
      entry.animation=animation;
      void animation.finished.then(()=>{
        if(entry.animation!==animation)return;
        entry.animation=undefined;settle();animation.cancel();
      },()=>{});
    }catch{settle();}
  }

  #remove(entry:Card){
    entry.labelObserver?.disconnect();
    entry.animation?.cancel();entry.animation=undefined;
    entry.button.remove();entry.icon.remove();
    entry.maintenance?.dispose();delete entry.native.dataset.mhaAlertOriginal;
    delete entry.card.dataset.mhaAlert;
    delete entry.body.dataset.mhaAlertContent;
    delete entry.body.dataset.mhaAlertMoving;
    delete entry.body.dataset.mhaAlertClosed;
    entry.body.inert=entry.originalInert;
    if(entry.originalId===null)entry.body.removeAttribute("id");
    else entry.body.id=entry.originalId;
    this.#cards.delete(entry.card);
  }

  clear(){for(const entry of this.#cards.values())this.#remove(entry);for(const [parent,surface] of this.#groups){surface.remove();delete parent.dataset.mhaAlertGroup;}this.#groups.clear();for(const style of this.#styles.values())style.remove();this.#styles.clear();}
}
