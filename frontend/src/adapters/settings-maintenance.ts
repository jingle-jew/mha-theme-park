import { showEntity, stopSubscription, type Hass, type HassState, type Unsubscribe } from "../ha";

type Kind="repairs"|"updates";
type Issue={domain:string;issue_id:string;ignored?:boolean;severity:string;[key:string]:unknown};
type NativeList=HTMLElement & {hass?:Hass;narrow?:boolean;repairsIssues?:Issue[];updateEntities?:HassState[]};
type Dashboard=HTMLElement & {hass?:Hass};
type Action="install"|"skip";
const systemTitles=new Set(["Home Assistant Core","Home Assistant Supervisor","Home Assistant Operating System"]);
const features=(state:HassState)=>Number(state.attributes.supported_features)||0;
const title=(state:HassState)=>String(state.attributes.title||state.attributes.friendly_name||state.entity_id);
const busy=(state:HassState)=>!!state.attributes.in_progress;
const priority=(state:HassState)=>["Home Assistant Core","Home Assistant Operating System","Home Assistant Supervisor"].indexOf(String(state.attributes.title));
export function dashboardUpdates(hass:Hass):HassState[]{
  return Object.values(hass.states).filter(s=>s.entity_id.startsWith("update.")&&s.state==="on"&&(features(s)&1)!==0&&!hass.entities?.[s.entity_id]?.hidden)
    .sort((a,b)=>{const x=priority(a),y=priority(b);return (x<0?3:x)-(y<0?3:y)||title(a).localeCompare(title(b),hass.language);});
}
export function requiresNativeInstall(state:HassState){return (features(state)&8)!==0||systemTitles.has(String(state.attributes.title));}
export function canSkip(state:HassState){return state.state==="on"&&!busy(state)&&!state.attributes.auto_update&&!(state.attributes.latest_version&&state.attributes.latest_version===state.attributes.skipped_version);}
function owned(tag:string){const el=document.createElement(tag);el.dataset.mhaOwned="";return el;}
type Row={element:HTMLElement;native:NativeList;skip:HTMLButtonElement;install:HTMLButtonElement;status:HTMLElement;state:HassState};
const severity:Record<string,number>={critical:1,error:2,warning:3};

/** Own the expanded contents, never overwrite properties of the dashboard's
 * truncated lists. Native list components retain issue dialogs, brand icons
 * and progress rendering. Only user clicks can invoke a maintenance action. */
export class MaintenancePanel {
  readonly element=owned("div");
  #rows=new Map<string,Row>();
  #repairs?:NativeList;
  #status=owned("div");
  #open=false;
  #timer?:number;
  #unsubscribe?:Unsubscribe;
  #epoch=0;
  #request=0;
  #loading=false;
  #lastFetch=0;
  #pending=new Set<string>();
  #errors=new Map<string,string>();
  #disposed=false;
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
    }
  }
  #hass(){return this.dashboard.hass??this.fallback;}
  #fr(){return (this.#hass().language??"").toLowerCase().startsWith("fr");}
  #label(key:string,fr:string,en:string){return this.#hass().localize?.(key)||(this.#fr()?fr:en);}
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
    this.#epoch++;this.#request++;this.#loading=false;
    if(this.#timer!==undefined)clearInterval(this.#timer);
    this.#timer=undefined;stopSubscription(this.#unsubscribe);this.#unsubscribe=undefined;
  }
  async #fetch(){
    if(!this.#open||this.#disposed)return;
    const epoch=this.#epoch,id=++this.#request,hass=this.#hass();
    this.#loading=true;this.#lastFetch=Date.now();
    this.#text(this.#status,this.#fr()?"Chargement des corrections…":"Loading repairs…");
    try{
      const result=await hass.callWS<{issues:Issue[]}>({type:"repairs/list_issues"});
      if(this.#disposed||!this.#open||epoch!==this.#epoch||id!==this.#request)return;
      if(!Array.isArray(result.issues))throw new Error("Invalid repairs response");
      const issues=result.issues.filter(issue=>!issue.ignored).sort((a,b)=>(severity[a.severity]??4)-(severity[b.severity]??4));
      try{await hass.loadBackendTranslation?.("issues",[...new Set(issues.map(issue=>issue.domain))]);}catch{/* Native list has fallback labels. */}
      if(this.#disposed||!this.#open||epoch!==this.#epoch||id!==this.#request)return;
      this.#repairs!.hass=this.#hass();
      this.#repairs!.repairsIssues=issues;
      this.#text(this.#status,issues.length?"":this.#fr()?"Aucune correction":"No repairs");
    }catch{
      if(epoch===this.#epoch&&id===this.#request&&this.#open){
        this.#repairs!.repairsIssues=this.original.repairsIssues??[];
        this.#text(this.#status,this.#fr()?"Liste complète indisponible. Ouvrir la page Corrections.":"Full list unavailable. Open the Repairs page.");
      }
    }finally{if(epoch===this.#epoch&&id===this.#request)this.#loading=false;}
  }
  #refresh(){
    const hass=this.#hass();
    if(this.kind==="repairs"){
      this.#repairs!.hass=hass;this.#repairs!.narrow=this.original.narrow;return;
    }
    const states=dashboardUpdates(hass),ids=new Set(states.map(s=>s.entity_id));
    for(const [id,row] of this.#rows)if(!ids.has(id)){row.element.remove();this.#rows.delete(id);this.#errors.delete(id);}
    let previous:Element=this.#status;
    for(const state of states){
      const id=state.entity_id;
      let row=this.#rows.get(id);
      if(!row){
        const element=owned("div");element.dataset.mhaUpdateRow=id;
        const native=document.createElement("ha-config-updates") as NativeList;native.dataset.mhaOwned="";
        const actions=owned("div");actions.dataset.mhaUpdateActions="";
        const skip=owned("button") as HTMLButtonElement,install=owned("button") as HTMLButtonElement;
        skip.type=install.type="button";skip.dataset.mhaUpdateSkip="";install.dataset.mhaUpdateInstall="";
        const status=owned("div");status.dataset.mhaUpdateStatus="";status.setAttribute("role","status");
        actions.append(skip,install);element.append(native,actions,status);
        row={element,native,skip,install,status,state};this.#rows.set(id,row);
        skip.addEventListener("click",()=>void this.#action(id,"skip"));
        install.addEventListener("click",()=>void this.#action(id,"install"));
      }
      const changed=row.state!==state||!row.native.updateEntities;
      row.state=state;row.native.narrow=this.original.narrow;
      if(changed)row.native.updateEntities=[state];
      const loading=busy(state)||this.#pending.has(id);
      row.skip.disabled=loading||!canSkip(state)||!hass.user?.is_admin;
      row.install.disabled=loading||!hass.user?.is_admin;
      this.#text(row.skip,this.#label("ui.dialogs.more_info_control.update.skip","Ignorer","Skip"));
      this.#text(row.install,loading?(this.#fr()?"En cours…":"In progress…"):this.#label("ui.dialogs.more_info_control.update.update","Mettre à jour","Update"));
      row.skip.title=state.attributes.auto_update?(this.#fr()?"Mise à jour automatique activée":"Automatic updates enabled"):"";
      row.install.title=requiresNativeInstall(state)?(this.#fr()?"Ouvrir les options natives de mise à jour et de sauvegarde":"Open native update and backup options"):"";
      row.skip.setAttribute("aria-label",row.skip.textContent+" : "+title(state));
      row.install.setAttribute("aria-label",row.install.textContent+" : "+title(state));
      this.#text(row.status,this.#errors.get(id)??"");
      if(previous.nextElementSibling!==row.element)previous.after(row.element);
      previous=row.element;
    }
    this.#text(this.#status,states.length?"":this.#fr()?"Aucune mise à jour disponible":"No updates available");
  }
  async #action(id:string,action:Action){
    if(!this.#open||this.#disposed||this.#pending.has(id))return;
    const hass=this.#hass(),state=hass.states[id],row=this.#rows.get(id);
    if(!hass.user?.is_admin||!row||!state||!dashboardUpdates(hass).some(s=>s.entity_id===id)||busy(state))return;
    if(action==="skip"&&!canSkip(state))return;
    if(action==="install"&&requiresNativeInstall(state)){showEntity(row.element,id);return;}
    const version=state.attributes.latest_version;
    const verb=action==="install"?(this.#fr()?"Installer":"Install"):(this.#fr()?"Ignorer":"Skip");
    if(!window.confirm(verb+" "+title(state)+" — "+String(version??"")+" ?"))return;
    const latest=this.#hass(),current=latest.states[id];
    // Revalidate after the confirmation; never act on a stale offer.
    if(!this.#open||this.#disposed||!current||!latest.user?.is_admin||current.attributes.latest_version!==version||!dashboardUpdates(latest).some(s=>s.entity_id===id)||busy(current)||(action==="skip"&&!canSkip(current)))return;
    if(action==="install"&&requiresNativeInstall(current)){showEntity(row.element,id);return;}
    this.#pending.add(id);this.#errors.delete(id);this.#refresh();
    try{
      const data:Record<string,unknown>={entity_id:id};
      if(action==="install"&&(features(current)&2)&&version)data.version=version;
      if(latest.callService)await latest.callService("update",action,data);
      else await latest.callWS({type:"call_service",domain:"update",service:action,service_data:data});
    }catch(error){if(!this.#disposed)this.#errors.set(id,String((error as Error)?.message??error));}
    finally{this.#pending.delete(id);if(this.#open&&!this.#disposed)this.#refresh();}
  }
  dispose(){this.#disposed=true;this.#open=false;this.#stop();this.element.remove();this.#rows.clear();}
}
