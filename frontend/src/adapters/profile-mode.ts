import { t } from "../i18n";
import { acrossShadow } from "./shadow";

type Radio = HTMLElement & {value:string; checked?:boolean; disabled?:boolean};
type RadioGroup = HTMLElement & {value:string; disabled?:boolean};
type ModeButton = HTMLElement & {disabled:boolean; appearance:string; variant:string; ariaPressed:string};
type Mounted = {group:RadioGroup; row:HTMLElement; observer:MutationObserver};
const marker = "data-mha-theme-mode-source";
const modes = ["auto","light","dark"] as const;

export const profileModeRules = `
  ha-radio-group[${marker}] { display:none!important; }
  [data-mha-theme-mode-buttons] {
    display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:8px;
    min-width:0; max-width:100%;
  }
  [data-mha-theme-mode-buttons] ha-button { flex:none; }
`;

export class ProfileModeButtons {
  #mounted = new Map<HTMLElement, Mounted>();

  #remove(host:HTMLElement) {
    const state=this.#mounted.get(host);
    if(!state)return;
    state.observer.disconnect();
    state.row.remove();
    state.group.removeAttribute(marker);
    this.#mounted.delete(host);
  }

  #sync(host:HTMLElement) {
    const root=host.shadowRoot;
    const group=root?.querySelector<RadioGroup>('ha-radio-group[name="dark_mode"]');
    const options=group ? modes.map(value=>group.querySelector<Radio>(`ha-radio-option[value="${value}"]`)) : [];
    if(!group || options.length!==3 || options.some(option=>!option) || !customElements.get("ha-button")){
      this.#remove(host);
      return;
    }
    let state=this.#mounted.get(host);
    if(state?.group!==group || !state.row.isConnected){
      this.#remove(host);
      const row=document.createElement("div");
      row.dataset.mhaOwned="";
      row.dataset.mhaThemeModeButtons="";
      row.slot=group.slot;
      row.setAttribute("role","group");
      const label=group.parentElement?.querySelector('[slot="headline"]')?.textContent?.trim();
      row.setAttribute("aria-label",label || t("ui.theme_mode"));
      for(const value of modes){
        const button=document.createElement("ha-button") as ModeButton;
        button.dataset.mode=value;
        button.variant="brand";
        button.addEventListener("click",()=>{
          const option=group.querySelector<Radio>(`ha-radio-option[value="${value}"]`);
          if(!option || option.disabled || group.disabled || group.value===value)return;
          group.value=value;
          group.dispatchEvent(new Event("change",{bubbles:true,composed:true}));
          this.#sync(host);
        });
        row.append(button);
      }
      const observer=new MutationObserver(()=>this.#sync(host));
      state={group,row,observer};
      this.#mounted.set(host,state);
      group.insertAdjacentElement("afterend",row);
      group.setAttribute(marker,"");
      observer.observe(group,{attributes:true,subtree:true,childList:true,characterData:true,attributeFilter:["value","checked","aria-checked","disabled"]});
    }
    const label=group.parentElement?.querySelector('[slot="headline"]')?.textContent?.trim();
    const accessible=label||t("ui.theme_mode");
    if(state.row.getAttribute("aria-label")!==accessible)state.row.setAttribute("aria-label",accessible);
    const selected=group.value || options.find(option=>option?.checked)?.value || "auto";
    for(const [index,button] of [...state.row.querySelectorAll<ModeButton>("ha-button")].entries()){
      const option=options[index]!;
      const active=option.value===selected;
      const text=option.textContent?.trim() || modes[index]!;
      if(button.textContent!==text)button.textContent=text;
      if(button.appearance!==(active?"accent":"filled"))button.appearance=active?"accent":"filled";
      if(button.ariaPressed!==String(active))button.ariaPressed=String(active);
      if(button.getAttribute("aria-pressed")!==String(active))button.setAttribute("aria-pressed",String(active));
      button.disabled=!!group.disabled||!!option.disabled;
    }
  }

  apply(hosts:ReadonlySet<HTMLElement>) {
    for(const host of this.#mounted.keys())if(!hosts.has(host)||!host.isConnected)this.#remove(host);
    for(const host of hosts)if(host.isConnected&&acrossShadow(host,"ha-pick-theme-row"))this.#sync(host);
  }

  clear(){for(const host of this.#mounted.keys())this.#remove(host);}
}
