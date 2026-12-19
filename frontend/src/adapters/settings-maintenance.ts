import { t, normalizeLanguage } from "../i18n";
import { stopSubscription, type Hass, type HassState, type Unsubscribe } from "../ha";

type Kind="repairs"|"updates";
type Issue={domain:string;issue_id:string;ignored?:boolean;severity:string;[key:string]:unknown};
type NativeList=HTMLElement & {hass?:Hass;narrow?:boolean;repairsIssues?:Issue[];updateEntities?:HassState[]};
type Dashboard=HTMLElement & {hass?:Hass};
const features=(state:HassState)=>Number(state.attributes.supported_features)||0;
const title=(state:HassState)=>String(state.attributes.title||state.attributes.friendly_name||state.entity_id);
const priority=(state:HassState)=>["Home Assistant Core","Home Assistant Operating System","Home Assistant Supervisor"].indexOf(String(state.attributes.title));
export function dashboardUpdates(hass:Hass):HassState[]{
  return Object.values(hass.states).filter(s=>s.entity_id.startsWith("update.")&&s.state==="on"&&(features(s)&1)!==0&&!hass.entities?.[s.entity_id]?.hidden)
    .sort((a,b)=>{const x=priority(a),y=priority(b);return (x<0?3:x)-(y<0?3:y)||title(a).localeCompare(title(b),hass.language);});
}
function owned(tag:string){const el=document.createElement(tag);el.dataset.mhaOwned="";return el;}
const severity:Record<string,number>={critical:1,error:2,warning:3};

/** Own the expanded contents, never overwrite properties of the dashboard's
 * truncated lists. Native list components retain issue dialogs, brand icons
 * and progress rendering. Maintenance actions remain in the native dialogs. */
export class MaintenancePanel {
  readonly element=owned("div");
  #updates?:NativeList;
  #repairs?:NativeList;
  #status=owned("div");
  #open=false;
  #installing=false;
  #cancelConfirmation?:()=>void;
  #installStatus="";
  #footer?:HTMLElement;
  #install?:HTMLButtonElement;
  #timer?:number;
  #unsubscribe?:Unsubscribe;
  #epoch=0;
  #request=0;
  #loading=false;
  #lastFetch=0;
  #disposed=false;
  #repairStatus:"loading"|"empty"|"error"|"ready"="ready";
  constructor(private kind:Kind,private dashboard:Dashboard,private original:NativeList,private fallback:Hass){
    this.element.dataset.mhaMaintenance="";
    this.#status.dataset.mhaMaintenanceStatus="";
    this.#status.setAttribute("role","status");
    this.element.append(this.#status);
    if(kind==="repairs"){
      this.#repairs=document.createElement("ha-config-repairs") as NativeList;
      this.#repairs.dataset.mhaOwned="";
      this.#repairs.hass=this.#hass();
      this.#repairs.narrow=original.narrow;
      this.#repairs.repairsIssues=original.repairsIssues??[];
      this.element.append(this.#repairs);
    }else{
      this.#updates=document.createElement("ha-config-updates") as NativeList;
      this.#updates.dataset.mhaOwned="";
      this.#updates.narrow=original.narrow;
      this.element.append(this.#updates);
      this.#footer=owned("div");this.#footer.dataset.mhaUpdateFooter="";
      this.#install=owned("button") as HTMLButtonElement;
      this.#install.type="button";this.#install.dataset.mhaUpdateAll="";
      this.#install.addEventListener("click",()=>void this.#installAll());
      this.#footer.append(this.#install);this.element.append(this.#footer);
    }
  }
  #hass(){return this.dashboard.hass??this.fallback;}
  #locale(){return normalizeLanguage(this.#hass().language);}
  #text(node:HTMLElement,value:string){if(node.textContent!==value)node.textContent=value;}
  update(hass:Hass){this.fallback=hass;if(this.#open)this.#refresh();}
  setOpen(open:boolean){
    if(this.#disposed||open===this.#open)return;
    this.#open=open;
    if(!open){this.#stop();return;}
    this.#refresh();
    if(this.kind==="repairs"){
      void this.#fetch();
      const epoch=this.#epoch,conn=this.#hass().connection;
      if(conn.subscribeEvents)void conn.subscribeEvents(()=>{if(this.#open&&epoch===this.#epoch)void this.#fetch();},"repairs_issue_registry_updated").then(unsub=>{
        if(!this.#open||epoch!==this.#epoch)stopSubscription(unsub);else this.#unsubscribe=unsub;
      }).catch(()=>{});
    }
    this.#timer=window.setInterval(()=>{
      if(!this.dashboard.isConnected){this.dispose();return;}
      this.#refresh();
      if(this.kind==="repairs"&&!this.#loading&&Date.now()-this.#lastFetch>15000)void this.#fetch();
    },1000);
  }
  #stop(){
    this.#cancelConfirmation?.();
    this.#epoch++;this.#request++;this.#loading=false;
    if(this.#timer!==undefined)clearInterval(this.#timer);
    this.#timer=undefined;stopSubscription(this.#unsubscribe);this.#unsubscribe=undefined;
  }
  async #fetch(){
    if(!this.#open||this.#disposed)return;
    const epoch=this.#epoch,id=++this.#request,hass=this.#hass();
    this.#loading=true;this.#lastFetch=Date.now();
    this.#repairStatus="loading";this.#paintRepairStatus();
    try{
      const result=await hass.callWS<{issues:Issue[]}>({type:"repairs/list_issues"});
      if(this.#disposed||!this.#open||epoch!==this.#epoch||id!==this.#request)return;
      if(!Array.isArray(result.issues))throw new Error("Invalid repairs response");
      const issues=result.issues.filter(issue=>!issue.ignored).sort((a,b)=>(severity[a.severity]??4)-(severity[b.severity]??4));
      try{await hass.loadBackendTranslation?.("issues",[...new Set(issues.map(issue=>issue.domain))]);}catch{/* Native list has fallback labels. */}
      if(this.#disposed||!this.#open||epoch!==this.#epoch||id!==this.#request)return;
      this.#repairs!.hass=this.#hass();
      this.#repairs!.repairsIssues=issues;
      this.#repairStatus=issues.length?"ready":"empty";this.#paintRepairStatus();
    }catch{
      if(epoch===this.#epoch&&id===this.#request&&this.#open){
        this.#repairs!.repairsIssues=this.original.repairsIssues??[];
        this.#repairStatus="error";this.#paintRepairStatus();
      }
    }finally{if(epoch===this.#epoch&&id===this.#request)this.#loading=false;}
  }
  #paintRepairStatus(){
    const key=this.#repairStatus==="loading"?"ui.loading_repairs":this.#repairStatus==="empty"?"ui.no_repairs":this.#repairStatus==="error"?"ui.full_list_unavailable_open_the_repairs_page":undefined;
    this.#text(this.#status,key?t(key,{},this.#locale()):"");
  }
  #eligible(hass:Hass){
    return dashboardUpdates(hass).filter(state=>!state.attributes.in_progress &&
      !(state.attributes.latest_version && state.attributes.latest_version===state.attributes.skipped_version));
  }
  #confirmUpdates(states:HassState[]):Promise<boolean>{
    const dialog=owned("ha-dialog") as HTMLElement & {open:boolean;headerTitle:string};
    const locale=this.#locale();
    dialog.headerTitle=t("ui.update_all",{},locale);
    const message=owned("div");
    message.style.whiteSpace="pre-line";
    message.textContent=t("ui.confirm_update_all",{items:states.map(s=>"• "+title(s)).join("\n")},locale);
    const footer=owned("div");
    footer.slot="footer";
    footer.style.cssText="display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap";
    dialog.append(message,footer);
    return new Promise(resolve=>{
      const finish=(accepted:boolean)=>{
        if(this.#cancelConfirmation!==cancel)return;
        this.#cancelConfirmation=undefined;
        dialog.remove();
        if(this.#open)this.#install?.focus();
        resolve(accepted);
      };
      const cancel=()=>finish(false);
      this.#cancelConfirmation=cancel;
      dialog.addEventListener("closed",cancel);
      for(const accept of [false,true]){
        const button=owned("ha-button");
        button.setAttribute("variant",accept?"brand":"neutral");
        button.setAttribute("appearance",accept?"accent":"outlined");
        button.textContent=t(accept?"ui.update_all":"ui.cancel",{},locale);
        button.addEventListener("click",()=>finish(accept));
        footer.append(button);
      }
      this.dashboard.shadowRoot!.append(dialog);
      dialog.open=true;
    });
  }
  async #installAll(){
    const hass=this.#hass();
    if(this.#installing||!this.#open||!hass.user?.is_admin||!hass.callService)return;
    const states=this.#eligible(hass);
    if(!states.length)return;
    if(this.#cancelConfirmation||!this.dashboard.shadowRoot)return;
    const epoch=this.#epoch;
    if(!await this.#confirmUpdates(states)||epoch!==this.#epoch||!this.#open||!this.dashboard.isConnected)return;
    // Re-check immediately after confirmation; HA remains authoritative.
    const current=this.#hass(),ids=new Set(states.map(s=>s.entity_id));
    const entities=this.#eligible(current).filter(s=>ids.has(s.entity_id)).map(s=>s.entity_id);
    if(!entities.length||!current.user?.is_admin||!current.callService)return;
    this.#installing=true;this.#refresh();
    try{
      await current.callService("update","install",{entity_id:entities});
      this.#installStatus=t("ui.updates_requested",{},this.#locale());
    }catch(error){
      this.#installStatus=t("ui.update_all_failed",{error:error instanceof Error?error.message:String(error)},this.#locale());
    }finally{this.#installing=false;this.#refresh();}
  }
  #refresh(){
    const hass=this.#hass();
    if(this.kind==="repairs"){
      this.#repairs!.hass=hass;this.#repairs!.narrow=this.original.narrow;this.#paintRepairStatus();return;
    }
    const states=dashboardUpdates(hass),list=this.#updates!;
    list.narrow=this.original.narrow;
    const previous=list.updateEntities;
    if(!previous||previous.length!==states.length||states.some((state,i)=>state!==previous[i]))
      list.updateEntities=states;
    if(this.#install){
      this.#text(this.#install,t("ui.update_all",{},this.#locale()));
      this.#install.disabled=!customElements.get("ha-dialog")||!customElements.get("ha-button")||this.#installing||!hass.user?.is_admin||!hass.callService||!this.#eligible(hass).length;
    }
    this.#text(this.#status,this.#installStatus||(states.length?"":t("ui.no_updates_available",{},this.#locale())));
  }
  dispose(){this.#disposed=true;this.#open=false;this.#stop();this.element.remove();}
}
