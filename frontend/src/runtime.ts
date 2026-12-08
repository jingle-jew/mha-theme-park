import { t, setLanguage } from "./i18n";
import { sameValue } from "./draft";
import { currentHass, host, navigate, route, isDashboard, type Hass, type Route } from "./ha";
import { getDocument, emptySnapshot, loadLegacy, initializeDevice, type DeviceDocument, type PreferenceDocument, type DocumentKey, readDevice, resolveDevice, saveDevice, type Snapshot, deviceKey, deviceScope } from "./preferences";
import { type Mode, type Values } from "./registry";
import { ThemeTokens } from "./adapters/tokens";
import { observeVisuals, type Observation } from "./adapters/visual-inheritance";

const recoveryKey = "mha-theme-park:safe";
const media = matchMedia("(prefers-color-scheme: dark)");

function sessionRecovery(): boolean {
  const queryRecovery = new URLSearchParams(location.search).get("mha_safe") === "1";
  try {
    if (queryRecovery) sessionStorage.setItem(recoveryKey, "1");
    return queryRecovery || sessionStorage.getItem(recoveryKey) === "1"; }
  catch { return queryRecovery; }
}

export type Diagnostic = "inactif" | "actif" | "cible absente" | "repli natif" | "erreur";
export interface Environment {
  hass: Hass;
  route: Route;
  values: Values;
  mode: Mode;
}

export class Runtime extends EventTarget {
  snapshot: Snapshot = emptySnapshot;
  loaded = false;
  failed = false;
  safe = sessionRecovery();
  diagnostics = new Map<string, Diagnostic>();
  values: Values = {};
  readonly tokens = new ThemeTokens();
  #hass?: Hass;
  #preview?: PreferenceDocument;
  #device?: DeviceDocument;
  #previewRoute?: string;
  #previewReturn?: string;
  #previewButton?: HTMLButtonElement;
  #frame = 0;
  #lastRoute?: Route;
  #theme = "";
  #detach?: () => void;
  #connectionEpoch = 0;
  #visualSamples = new Map<string, Observation>();
  #visualSampleTimers: number[] = [];
  #visualSampleSignature = "";

  #visualKey(dashboard: string, mode: Mode): string {
    return JSON.stringify([this.hass?.user?.id, this.hass?.themes?.theme, dashboard, mode]);
  }
  visualInheritance(dashboard: string, mode: Mode): Observation {
    return this.#visualSamples.get(this.#visualKey(dashboard,mode)) ?? {};
  }
  #scheduleVisualSample(active: Route, mode: Mode, values: Values): void {
    const signature=JSON.stringify([this.frontendEnabled,active.dashboard,location.pathname,mode,this.hass?.themes?.theme,
      Object.fromEntries(Object.entries(values).filter(([key])=>key.startsWith("charts.")||key.startsWith("gauges.")||key.startsWith("palette.")))]);
    if(signature===this.#visualSampleSignature)return;
    this.#visualSampleSignature=signature;
    for(const timer of this.#visualSampleTimers)window.clearTimeout(timer);
    this.#visualSampleTimers=[];
    if(!this.frontendEnabled||!active.dashboard)return;
    const board=active.dashboard, key=this.#visualKey(board,mode);
    // Bounded, read-only observations on actual dashboards; never mount
    // hidden charts or keep an observer running outside the editor.
    const sample=()=>{
      const root=host();
      if(!root||route(this.hass).dashboard!==board||this.mode!==mode)return;
      const observed=observeVisuals(root,this.values);
      if(Object.keys(observed).length&&!sameValue(this.#visualSamples.get(key),observed)){this.#visualSamples.set(key,observed);this.changed();}
    };
    for(const delay of [500,1500,4000])this.#visualSampleTimers.push(window.setTimeout(sample,delay));
  }

  constructor() {
    super();
    new MutationObserver(this.schedule).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    for (const event of ["location-changed", "popstate", "connection-status"]) window.addEventListener(event, this.schedule);
    media.addEventListener("change", this.schedule);
    window.addEventListener("storage", (event) => {
      const user = this.#hass?.user?.id;
      if (user && (event.key === deviceKey(user) || event.key === null)) {
        try {const local=readDevice(user);if(local)this.#receiveLocal(local);else {this.#device=undefined;this.#receive(emptySnapshot,false);}} catch {this.failed=true;this.#receive(emptySnapshot,false);}
      }
    });
    void this.#bootstrap();
  }

  get hass(): Hass | undefined { return currentHass() ?? this.#hass; }
  get frontendEnabled(): boolean {
    const hass = this.hass;
    return !!hass && this.loaded && this.snapshot.enabled && !this.safe && !hass.config?.safe_mode && !hass.config?.recovery_mode;
  }
  get mode(): Mode { return (this.hass?.themes?.darkMode ?? media.matches) ? "dark" : "light"; }
  get documents(): PreferenceDocument[] { return this.#device ? [this.#device] : []; }

  async #bootstrap(): Promise<void> {
    await customElements.whenDefined("home-assistant");
    for (let attempts = 0; attempts < 100; attempts++) {
      const context = currentHass();
      if (context?.user && context.panels) {
        this.bind(context);
        return;
      }
      await new Promise((done) => setTimeout(done, 100));
    }
  }

  bind(hass: Hass): void {
    if (!hass.user) return;
    const changed = this.#hass?.connection !== hass.connection || this.#hass?.user?.id !== hass.user.id;
    this.#hass = hass;

    if (changed) {
      this.#detach?.();
      this.#visualSamples.clear();
      this.#visualSampleSignature="";
      this.#preview = undefined;
      this.#device=undefined;
      const connected=()=>{if(!this.loaded)void this.#connect(hass);};
      hass.connection.addEventListener("ready",connected);
      this.#detach=()=>hass.connection.removeEventListener("ready",connected);
      void this.#connect(hass);
    }
    this.schedule();
  }

  async #connect(hass:Hass):Promise<void>{
    const epoch=++this.#connectionEpoch,user=hass.user!.id;
    this.failed=false;
    try{
      let local=readDevice(user);
      if(!local){
        this.#receive(emptySnapshot,false);
        const legacy=await loadLegacy(hass);
        if(epoch!==this.#connectionEpoch)return;
        const panels=hass.panels??{};
        const preferred=hass.userData?.default_panel||hass.systemData?.default_panel||"lovelace";
        const dashboard=isDashboard(panels[preferred])?preferred:Object.entries(panels).find(([,p])=>isDashboard(p))?.[0];
        local=await initializeDevice(user,legacy,dashboard);
      }
      if(epoch===this.#connectionEpoch)this.#receiveLocal(local);
    }catch{if(epoch===this.#connectionEpoch){this.failed=true;this.#receive(emptySnapshot,false);}}
  }

  #receiveLocal(local:DeviceDocument):void{
    this.#device=local;this.failed=false;
    this.#receive({...emptySnapshot,enabled:local.enabled,controlRevision:local.revision},true);
  }

  #receive(data: Snapshot, loaded: boolean): void {
    this.snapshot = data;
    this.loaded = loaded;
    this.refresh();
    this.changed();
  }

  changed(): void { this.dispatchEvent(new Event("change")); }

  report(feature: string, state: Diagnostic): void {
    if (this.diagnostics.get(feature) === state) return;
    this.diagnostics.set(feature, state);
    this.changed();
  }

  schedule = (): void => {
    if (!this.#frame) this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      const hass = currentHass();
      if (hass?.user && (this.#hass?.user?.id !== hass.user.id || this.#hass?.connection !== hass.connection)) this.bind(hass);
      this.refresh();
    });
  };

  refresh(): void {
    const hass = this.hass;
    if(hass&&setLanguage(hass.language)){this.#theme="";this.changed();}
    const activeRoute = route(hass);
    const mode = this.mode;
    const theme = `${mode}:${hass?.themes?.theme ?? ""}:${document.documentElement.getAttribute("style") ?? ""}`;
    let values: Values = {};
    if (this.frontendEnabled) {
      const document = this.#preview && activeRoute.path === this.#previewRoute ? this.#preview : this.#device;
      values = resolveDevice(document, activeRoute.dashboard, mode);
    }
    if (this.#preview && this.#lastRoute?.path === this.#previewRoute && activeRoute.path !== this.#previewRoute) {
      this.#preview = undefined;
      this.#previewRoute = undefined;
      this.#previewReturn = undefined;
    }
    this.#paintPreviewButton(activeRoute.path);
    if(this.#theme&&theme!==this.#theme){this.#visualSamples.clear();this.#visualSampleSignature="";}
    this.#scheduleVisualSample(activeRoute,mode,values);
    if (theme === this.#theme && sameValue(values, this.values) && sameValue(activeRoute, this.#lastRoute)) return;
    this.#theme = theme;
    this.#lastRoute = activeRoute;
    this.values = values;
    this.tokens.apply(values);
    this.dispatchEvent(new Event("effects"));
  }

  context(): Environment | undefined {
    const hass = this.hass;
    return hass ? { hass, route: route(hass), values: this.values, mode: this.mode } : undefined;
  }

  setPreview(document?: PreferenceDocument, path?: string, returnPath?: string): void {
    this.#preview = document;
    this.#previewRoute = path;
    this.#previewReturn = returnPath;
    this.refresh();
  }

  #paintPreviewButton(path: string): void {
    if (!this.#preview || this.safe || !this.snapshot.enabled || path !== this.#previewRoute) {
      this.#previewButton?.remove();
      this.#previewButton = undefined;
      return;
    }
    if (this.#previewButton) { this.#previewButton.textContent=t("ui.end_mha_preview"); return; }
    const button = document.createElement("button");
    button.dataset.mhaOwned = "";
    button.type = "button";
    button.textContent = t("ui.end_mha_preview");
    button.style.cssText = "position:fixed;z-index:8;inset-inline-start:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));padding:12px;background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:8px;cursor:pointer;font:inherit;";
    button.onclick = () => {
      const target = this.#previewReturn ?? "/mha-theme-park";
      this.setPreview();
      navigate(target);
    };
    document.body.append(button);
    this.#previewButton = button;
  }

  async save(document: PreferenceDocument):Promise<void>{
    const user=this.#hass?.user?.id;
    if(!user||!this.loaded)throw Error("Local preferences unavailable");
    const persisted=await saveDevice(user,document);
    if(user===this.#hass?.user?.id)this.#receiveLocal(persisted);
  }
  async conflictRefresh(_key:DocumentKey):Promise<PreferenceDocument>{
    const user=this.#hass?.user?.id;
    const local=user&&readDevice(user);
    if(!local)throw Error("Local preferences unavailable");
    this.#receiveLocal(local);return local;
  }
  async resetAll():Promise<void>{
    const current=getDocument(this.documents,deviceScope);
    await this.save({...current,entries:{}});
  }
  async setGlobal(enabled:boolean):Promise<void>{
    const user=this.#hass?.user?.id;
    if(!user||!this.#device)throw Error("Local preferences unavailable");
    const persisted=await saveDevice(user,this.#device,enabled);
    if(user===this.#hass?.user?.id)this.#receiveLocal(persisted);
  }

  setSafe(safe: boolean): void {
    this.safe = safe;
    try {
      if (safe) sessionStorage.setItem(recoveryKey, "1");
      else sessionStorage.removeItem(recoveryKey);
    } catch { /* Recovery remains available in the current page. */ }
    if (!safe && new URLSearchParams(location.search).has("mha_safe")) {
      const url = new URL(location.href);
      url.searchParams.delete("mha_safe");
      history.replaceState(history.state, "", url);
    }
    this.refresh();
    this.changed();
  }
}

export const runtime = new Runtime();
