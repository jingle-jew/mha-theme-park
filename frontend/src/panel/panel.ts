import { html, LitElement, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { styleMap } from "lit/directives/style-map.js";
import { Draft } from "../draft";
import { AutoSaveQueue } from "../autosave";
import { isDashboard, navigate, type Hass } from "../ha";
import { getDocument, resolveDevice, resolveDeviceRaw, deviceScope, sameKey, type DocumentKey } from "../preferences";
import { definitions, setting, validValue, type Application, type Definition, type Mode, type Value, type Values } from "../registry";
import { moduleIds, moduleOf, modules, owns, suspensionKey, visualKeys, type ModuleId } from "../modules/registry";
import { exportYaml, makePreset, parsePreset, planImport, type Preset, type TransferChange } from "../modules/transfer";
import { cssNameForKey, validCssName } from "../advanced/validation";
import { cssCycles, directPreference, discoverVariables, mappedVariables, variableKey, type VariableInfo } from "../advanced/catalog";
import { runtime } from "../runtime";
import { inheritedAppearance } from "../adapters/inheritance";
import type { ScreenSaver } from "../screensaver/saver";
import { clockDefaults, clockPalette, clockfaces, faceOf, renderClockface, saverBackground } from "../screensaver/clockfaces";
import { backgroundMode, clockColorSource, gradientSource, saverDim } from "../screensaver/clockfaces/model";
import { saverTheme } from "../screensaver/theme";
import { generatePalette, palettes } from "./palette";
import { appearancePreview } from "./preview";
import { chartStyles, gaugeStyles, chartPreview, gaugePreview } from "./visual-previews";
import { controlRow, formatted } from "./setting-control";
import { settingVisible } from "./visibility";
import { panelStyles } from "./styles";
import { NativeCompatibility } from "./native/compatibility";
import { card, alert, expansion, dialog } from "./native/surfaces";
import { input as nativeInput, select as nativeSelect, slider as nativeSlider, button as nativeButton, toggle as nativeToggle, multiline as nativeMultiline, presetButton, cardAction } from "./native/controls";
import { parseHexColor, formatHexColor, paletteSwatches } from "./native/color-editor";
import type { Rgb } from "./native/controls";
import "./native/color-sliders";
import { displayColor } from "./color";
import { groups, pageFromPath, pageInfo, pageLink, pageModules, ownsPage, plainNavigation, type PageId } from "./navigation";

const tabNames = { home: "Studio", transfer: "Importer / exporter", diagnostic: "Diagnostics" };

const descriptions: Record<string, string> = {
  "screensaver.backgroundMode": "Le fond original reprend le design du cadran. Les autres fonds sont indépendants.",
  "screensaver.gradientSource": "La palette MHA active génère automatiquement le dégradé. Personnalisé conserve vos deux couleurs.",
  "screensaver.clockColorSource": "Les couleurs du cadran peuvent suivre le thème MHA ou être personnalisées indépendamment du fond.",
  "screensaver.blur": "Floute le fond et, s’il est translucide, l’interface Home Assistant derrière lui. Le cadran reste net.",
  "screensaver.backgroundTransparency": "À 100 %, le fond disparaît et laisse voir Home Assistant. Le cadran conserve sa propre transparence.",
  "charts.barInterval": "Automatique adapte le nombre d’échantillons à la taille et à la période du graphique. Sans réglage, les courbes restent natives et les barres utilisent le mode automatique. Aucun désactive l’agrégation.",
  "charts.barMethod": "Moyenne des échantillons par défaut. La somme convient uniquement aux quantités additives par intervalle, pas aux températures, puissances instantanées ni compteurs cumulatifs.",
  "charts.barSpacing": "Espace entre les groupes de barres. Valeur par défaut : 30 %. Les données Recorder ne sont jamais modifiées.",
  "frame.enabled": "Détache l’interface Home Assistant du bord de l’écran.",
  "sidebar.position": "Choisit le côté de la barre latérale et du panneau de notifications.",
  "sidebar.notificationsFloating": "Détache le panneau de notifications et reprend les couleurs, le flou et la géométrie de la barre latérale.",
  "sidebar.floating": "Détache la barre latérale des bords de l’écran. Sur grand écran, l’en-tête suit par défaut le fond de la page.",
  "sidebar.title": "Remplace le titre Home Assistant dans la barre déployée. Jusqu’à 80 caractères sur une ligne.",
  "dialog.blur": "Adoucit l’arrière-plan lorsque Home Assistant ouvre une fenêtre.",
  "dialog.brightness": "Assombrit ou éclaircit l’arrière-plan. À 100 %, le filtre de luminosité est neutre.",
  "dialog.surfaceBlur": "Floute ce qui apparaît à travers la surface de la fenêtre.",
  "dialog.surfaceOpacity": "Augmentez la transparence pour voir le flou à travers la surface.",
  "native.activity": "Ajoute des surfaces et aère la chronologie d’origine.",
  "native.history": "Présente les graphiques et leurs filtres dans des panneaux distincts.",
  "native.todo": "Harmonise le panneau des listes de tâches et ses boutons de création.",
  "native.calendar": "Harmonise les filtres colorés, la navigation et les boutons du calendrier.",
  "native.settingsIcons": "Utilise une teinte douce de la couleur d’accent du thème.",
  "native.collapsibleAlerts": "Replie les corrections et mises à jour dans les paramètres, avec un accès direct à leurs pages.",
  "title.visible": "Affiche le titre natif lorsqu’il existe. Home Assistant le remplace par les onglets sur les dashboards à plusieurs vues.",
  "header.actions": "Rassemble les commandes du dashboard sous un bouton à trois points.",
  "tiles.slider": "OneUI arrondit le curseur de Home Assistant. Material applique le style Material Design 3 aux curseurs à piste simple.",
};

const shapes = [
  { name: "Net", card: "8px", tile: "8px", button: "6px", chip: "6px", badge: "6px", field: "6px" },
  { name: "Équilibré", card: "20px", tile: "18px", button: "14px", chip: "16px", badge: "16px", field: "12px" },
  { name: "Rond", card: "30px", tile: "26px", button: "32px", chip: "32px", badge: "24px", field: "20px" },
];

const shapeKeys = ["shape.cards", "shape.tiles", "shape.buttons", "shape.chips", "shape.badges", "shape.fields"] as const;
const nativePages = [["logbook", "Activité"], ["history", "Historique"]] as const;

function shapeValues(shape: typeof shapes[number]) {
  return [shape.card, shape.tile, shape.button, shape.chip, shape.badge, shape.field];
}

function glyph(icon: string) {
  return html`<ha-icon .icon=${icon} aria-hidden="true"></ha-icon>`;
}

type Tab = PageId;
type ConfigTab = ModuleId;
const drafts = new Map<string, Draft>();
const autosave = new AutoSaveQueue({
  actor:()=>runtime.hass?.user?.id,
  save:async document=>{await runtime.save(document);return getDocument(runtime.documents,document);},
  refresh:document=>runtime.conflictRefresh(document),
});
autosave.addEventListener("change",()=>runtime.changed());
window.addEventListener("beforeunload",event=>{
  if(autosave.pending){autosave.flushAll();event.preventDefault();event.returnValue="";}
});
let lastActor: string | undefined;


function configTab(tab: Tab): tab is ConfigTab { return Object.hasOwn(modules, tab); }
function tabName(tab: Tab): string { return configTab(tab) ? pageInfo(tab).label : tabNames[tab]; }
function matchesTab(tab: Tab): (key: string) => boolean { return configTab(tab) ? key => ownsPage(tab, key) : () => true; }
const availableModules = () => moduleIds.filter(id => id === "advanced" || visualKeys(id).length > 0);
function keyOf(key: DocumentKey): string { return `${key.owner}:${key.dashboard}`; }

class ThemeParkEditor extends LitElement {
  static properties = { hass: { attribute: false }, narrow: { type: Boolean } };
  static styles = panelStyles;
  declare hass?: Hass;
  declare narrow: boolean;
  #tab: Tab = pageFromPath(location.pathname);
  #ui = new NativeCompatibility(this);
  #mode: "" | Mode = "";
  #errors = new Map<string, string>();
  #notice = "";
  #conflict = false;
  #busy = false;
  #sliderPointer?: number;
  #sliderDraft?: Draft;
  #beginSlider=(event:PointerEvent)=>{
    if(event.composedPath().some(node=>node instanceof HTMLElement&&
      (node.localName==="ha-slider"||(node.localName==="input"&&(node as HTMLInputElement).type==="range")))){
      this.#sliderPointer=event.pointerId;
      this.#sliderDraft=this.#draft();
    }
  };
  #endSlider=(event:PointerEvent)=>{
    if(event.pointerId!==this.#sliderPointer)return;
    this.#sliderPointer=undefined;
    if(this.#sliderDraft)autosave.flush(this.#sliderDraft);
    autosave.flush(this.#draft());
    this.#sliderDraft=undefined;
  };
  #seed = "#6d8e7a";
  #seedExpanded = false;
  #previewDashboard = "";
  #demoGauge = 74;
  #variables?: VariableInfo[];
  #variableSearch = "";
  #variableOrigin = "";
  #variableModified = false;
  #variableLimit = 60;
  #newVariable = "";
  #exportName = "Theme Park";
  #exportModules = new Set<ModuleId>(moduleIds);
  #importModules = new Set<ModuleId>();
  #importText = "";
  #importPreset?: Preset;
  #replaceImport = false;
  #transferError = "";
  #transferNotice = "";
  #saver?: ScreenSaver;
  #clockPreviewTimer?: number;
  #yamlExpanded = false;
  #dialog?: {kind:"color"; key:string; def:Definition; raw:string; inherited:string; seed?:boolean} |
    {kind:"confirm"; title:string; message:string; action:()=>void};
  #closeDialog = () => { this.#dialog=undefined;this.requestUpdate(); };

  #confirm(title:string,message:string,action:()=>void) {
    this.#dialog={kind:"confirm",title,message,action};this.requestUpdate();
  }

  #specialDialog() {
    const state=this.#dialog;
    let title="", content=html``, actions=html``;
    if(state?.kind==="confirm"){
      title=state.title;
      content=html`<div class="special-dialog confirmation-dialog"><p>${state.message}</p></div>`;
      actions=html`
        ${nativeButton(this.#ui,"Annuler",this.#closeDialog)}
        ${nativeButton(this.#ui,"Confirmer",()=>{this.#closeDialog();state.action();},false,true)}
      `;
    }else if(state?.kind==="color"){
      title=state.def.label;
      const resolved=parseHexColor(state.raw)??parseHexColor(displayColor(state.inherited)??"");
      const rgb=resolved?.rgb??[0,0,0] as Rgb;
      const alpha=resolved?.alpha??255;
      const activeStyle=getComputedStyle(this);
      const palette=paletteSwatches(definitions,token=>activeStyle.getPropertyValue("--"+token));
      const selectedColor=resolved?formatHexColor(rgb,255):undefined;
      const change=(raw:string)=>{state.raw=raw;this.requestUpdate();};
      content=html`<div class="special-dialog color-editor">
        <div class="color-sample" aria-label="Aperçu de la couleur"><span style=${styleMap({backgroundColor:resolved?formatHexColor(rgb,state.seed?255:alpha):"transparent"})}></span></div>
        ${palette.length?html`<div class="color-palette" role="group" aria-label="Palette active">
          <span class="color-palette-label">Palette active</span>
          <div class="color-palette-swatches">${palette.map(item=>html`
            <button type="button" class="color-palette-swatch" title=${item.label}
              aria-label=${item.label} aria-pressed=${selectedColor===item.color}
              data-palette-roles=${item.roles.join(" ")} @click=${()=>change(formatHexColor(item.rgb,state.seed?255:alpha))}>
              <span style=${styleMap({backgroundColor:item.color})}></span>
            </button>`)}</div>
        </div>`:nothing}
        <mha-color-sliders .rgb=${rgb} .alpha=${alpha} .opaque=${!!state.seed}
          @color-changed=${(event:CustomEvent<{value:Rgb}>)=>change(formatHexColor(event.detail.value,state.seed?255:alpha))}
          @alpha-changed=${(event:CustomEvent<{value:number}>)=>change(formatHexColor(rgb,event.detail.value))}></mha-color-sliders>
      </div>`;
      actions=html`
          ${nativeButton(this.#ui,"Annuler",this.#closeDialog)}
          ${nativeButton(this.#ui,"Appliquer",()=>{if(state.raw){if(state.seed)this.#seed=formatHexColor(parseHexColor(state.raw)!.rgb,255);else this.#set(state.key,state.def,state.raw);}this.#closeDialog();},!state.raw,true)}
      `;

    }
    return dialog(this.#ui,title,content,!!state,this.#closeDialog,actions);
  }


  constructor() { super(); this.narrow = false; }

  connectedCallback(): void {
    super.connectedCallback();
    this.#clockPreviewTimer=window.setInterval(()=>{if(this.#tab==="screensaver"&&!this.#sliderPointer)this.requestUpdate();},15000);
    runtime.addEventListener("change", this.#runtimeChanged);
    runtime.addEventListener("effects", this.#runtimeChanged);
    window.addEventListener("location-changed", this.#routeChanged);
    window.addEventListener("popstate", this.#routeChanged);
    this.addEventListener("pointerdown",this.#beginSlider,true);
    window.addEventListener("pointerup",this.#endSlider,true);
    window.addEventListener("pointercancel",this.#endSlider,true);
    this.#routeChanged();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.#clockPreviewTimer);
    runtime.removeEventListener("change", this.#runtimeChanged);
    runtime.removeEventListener("effects", this.#runtimeChanged);
    window.removeEventListener("location-changed", this.#routeChanged);
    window.removeEventListener("popstate", this.#routeChanged);
    this.#saver?.close();
    this.removeEventListener("pointerdown",this.#beginSlider,true);
    window.removeEventListener("pointerup",this.#endSlider,true);
    window.removeEventListener("pointercancel",this.#endSlider,true);
    autosave.flushAll();
  }

  protected willUpdate(): void {
    const id = this.hass?.user?.id;
    if (id && id !== lastActor) {
      if (lastActor !== undefined) {
        autosave.clear();
        drafts.clear();
        this.#dialog=undefined;
        this.#tab = pageFromPath(location.pathname);
      }
      lastActor = id;
    }
  }

  #runtimeChanged = (): void => { this.requestUpdate(); };
  get #key(): DocumentKey {
    return deviceScope;
  }

  #draft(): Draft {
    const key = this.#key;
    const saved = getDocument(runtime.documents, key);
    const draft = drafts.get(keyOf(key));
    if (draft && (draft.dirty || autosave.has(draft) || draft===this.#sliderDraft)) return draft;
    const clean = new Draft(saved);
    drafts.set(keyOf(key), clean);
    return clean;
  }

  #dashboards(): [string, string][] {
    return Object.entries((this.hass ?? runtime.hass)?.panels ?? {}).filter(([, panel]) => isDashboard(panel))
      .map(([id, panel]) => [id, id === "home" ? "Accueil" : panel.title || (id === "lovelace" ? "Aperçu" : id)]);
  }

  #routeChanged = (): void => {
    if (!/^\/mha-theme-park(?:\/|$)/.test(location.pathname)) return;
    this.#activatePage(pageFromPath(location.pathname));
  };

  #changeTab(tab: Tab): void {
    if(tab==="tabs")tab="header";
    if (location.pathname !== pageLink(tab)) navigate(pageLink(tab, location.search));
    else this.#activatePage(tab);
  }

  #activatePage(tab: Tab): void {
    if (this.#tab !== tab) {
      autosave.flushAll();
      this.#sliderPointer=undefined;this.#sliderDraft=undefined;
      this.#dialog=undefined;
      this.#notice = "";
      this.#conflict = false;
      this.#errors.clear();
    }
    this.#tab = tab;
    if (tab === "advanced" && !this.#variables) this.#variables = discoverVariables(runtime.tokens);
    this.requestUpdate();
  }

  #download(text: string, extension: string, mime: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = (this.#exportName.trim().replace(/[^a-zA-Z0-9_-]+/g, "-") || "mha-theme-park") + "." + extension;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  #loadPreset(text: string): void {
    this.#importText = text;
    this.#importPreset = undefined;
    this.#importModules.clear();
    this.#transferError = "";
    this.#transferNotice = "";
    try {
      const preset = parsePreset(text);
      this.#importPreset = preset;
      this.#importModules = new Set(Object.keys(preset.modules) as ModuleId[]);
    } catch (error) { this.#transferError = error instanceof Error ? error.message : "Preset invalide"; }
    this.requestUpdate();
  }

  #transfer(draft: Draft) {
    const saved = getDocument(runtime.documents, this.#key);
    const preset = makePreset(this.#exportName, saved.entries, [...this.#exportModules]);
    const selectedEntries = Object.fromEntries(Object.values(preset.modules).flatMap(module => Object.entries(module.preferences)));
    const report = exportYaml(this.#exportName, selectedEntries);
    let changes: TransferChange[] = [];
    let error = this.#transferError;
    const importModules = [...this.#importModules];
    if (this.#importPreset) {
      try {
        changes = planImport(this.#importPreset, importModules, draft.document.entries, this.#key, this.#replaceImport);
        const current = draft.document;
        const raw = resolveDeviceRaw(current,this.#previewDashboard || this.#dashboards()[0]?.[0] || undefined,this.#mode || runtime.mode);
        for (const id of importModules) {
          const stateKey = suspensionKey(id);
          const explicit = this.#importPreset.modules[id]?.preferences[stateKey];
          if (explicit || raw[stateKey] !== true || !changes.some(change=>owns(id,change.key)&&change.after)) continue;
          const after = {value:false,apply:"frontend" as const};
          changes = changes.filter(change=>change.key!==stateKey);
          if (current.entries[stateKey]?.value!==false) changes.push({key:stateKey,before:current.entries[stateKey],after});
        }
      } catch (reason) { error = reason instanceof Error ? reason.message : "Import incompatible"; }
    }
    const affected = importModules.filter(id => draft.dirtyFor(key => owns(id, key)));
    const toggle = (set: Set<ModuleId>, id: ModuleId, checked: boolean) => { if (checked) set.add(id); else set.delete(id); this.requestUpdate(); };
    const show = (entry: TransferChange["after"]) => entry ? JSON.stringify(entry.value) : "—";
    const choices = (ids: ModuleId[], set: Set<ModuleId>, prefix:string) => html`<div class="transfer-modules">${ids.map(id=>nativeToggle(this.#ui,{id:prefix+"-"+id,label:modules[id].label,value:set.has(id),changed:checked=>toggle(set,id,checked)},true))}</div>`;
    return html`<div class="settings-column native-transfer">
      <p class="description">Les presets contiennent les surcharges enregistrées sur cet appareil, sans données personnelles ni thème d’origine.</p>
      <section class="module-section">${this.#moduleCard(html`<h2>Exporter</h2>
        <span>Nom</span>${nativeInput(this.#ui,{id:"export-name",label:"Nom",value:this.#exportName,changed:value=>{this.#exportName=value.slice(0,120);this.requestUpdate();}})}
        ${choices(availableModules(),this.#exportModules,"export-module")}
        <div class="actions">${nativeButton(this.#ui,"Tout sélectionner",()=>{this.#exportModules=new Set(availableModules());this.requestUpdate();})}
          ${nativeButton(this.#ui,"Aucun",()=>{this.#exportModules.clear();this.requestUpdate();})}</div>
        <p>${Object.keys(selectedEntries).length} surcharges explicites</p>
        <div class="actions">
          ${nativeButton(this.#ui,"Exporter le preset JSON",()=>this.#download(JSON.stringify(preset,null,2),"json","application/json"),!Object.keys(selectedEntries).length,true)}
          ${nativeButton(this.#ui,"Exporter YAML",()=>this.#download(report.yaml,"yaml","text/yaml"),!report.faithful.length&&!report.approximate.length)}
        </div>
        ${expansion(this.#ui,"Rapport de compatibilité YAML",html`
          <p class="description">Seules les variables explicites compatibles sont exportées. Le thème source n'est pas inclus ; le résultat n'est pas une reproduction autonome garantie. Vérifiez les licences avant redistribution.</p>
          ${([["Correspondances directes",report.faithful],["Approximations et portées perdues",report.approximate],["Nécessitent MHA / non exportées",report.requiresMha],["Références à vérifier",report.references]] as const).map(([label,keys])=>html`<h3>${label} (${keys.length})</h3><p class="description">${keys.join(", ")||"Aucune"}</p>`)}
        `,this.#yamlExpanded,value=>{this.#yamlExpanded=value;this.requestUpdate();})}
      `)}</section>
      <section class="module-section">${this.#moduleCard(html`<h2>Importer un preset MHA</h2>
        <input id="preset-file" type="file" accept=".json,application/json" hidden @change=${async(event:Event)=>{
          const input=event.currentTarget as HTMLInputElement;const file=input.files?.[0];input.value="";
          if(!file)return;
          if(file.size>500_000){this.#transferError="Fichier trop volumineux";this.#importPreset=undefined;this.requestUpdate();return;}
          try{const text=await file.text();if(this.isConnected)this.#loadPreset(text);}
          catch{this.#transferError="Impossible de lire le fichier.";this.#importPreset=undefined;this.requestUpdate();}
        }}>
        ${nativeButton(this.#ui,"Choisir un fichier JSON",()=>this.renderRoot.querySelector<HTMLInputElement>("#preset-file")?.click())}
        ${nativeMultiline(this.#ui,this.hass??runtime.hass,{id:"preset-json",label:"Ou coller le JSON",value:this.#importText,changed:value=>{this.#importText=value;this.#importPreset=undefined;this.#transferError="";this.requestUpdate();}})}
        ${nativeButton(this.#ui,"Valider le preset",()=>this.#loadPreset(this.#importText))}
        ${this.#importPreset?html`<h3>${this.#importPreset.name}</h3>
          ${this.#importPreset.partialModules?.includes("shapes")?alert(this.#ui,"Ancien preset : le rayon des cartes est transféré vers Mise en forme sans remplacer les autres rayons.","info"):nothing}
          ${choices(Object.keys(this.#importPreset.modules) as ModuleId[],this.#importModules,"import-module")}
          ${nativeSelect(this.#ui,{id:"import-mode",label:"Mode",value:this.#replaceImport?"replace":"merge",choices:[{value:"merge",label:"Fusionner les surcharges"},{value:"replace",label:"Remplacer uniquement les modules sélectionnés"}],changed:value=>{this.#replaceImport=value==="replace";this.requestUpdate();}})}
          <p>${changes.length} modification(s) · ${changes.filter(change=>change.before!==undefined).length} valeur(s) existante(s) concernée(s)</p>
          ${affected.length?alert(this.#ui,`Brouillons existants : ${affected.map(id=>modules[id].label).join(", ")}. Attendez leur sauvegarde avant d'importer.`,"warning"):nothing}
          <div class="variable-list">${changes.slice(0,150).map(change=>card(this.#ui,html`<div class="special-row"><strong>${change.key}</strong><small>${show(change.before)} → ${show(change.after)}</small></div>`))}</div>
          ${changes.length>150?html`<small>${changes.length-150} autres modifications.</small>`:nothing}
          ${nativeButton(this.#ui,"Importer les réglages",()=>this.#confirm("Importer les réglages","Les réglages sélectionnés seront enregistrés automatiquement.",()=>{for(const change of changes)draft.edit(change.key,change.after);this.#transferNotice="Import lancé.";this.#importPreset=undefined;this.#scheduleSave(draft);this.requestUpdate();}),!!error||!changes.length||!!affected.length||this.#busy,true)}
        `:nothing}
        ${error?alert(this.#ui,error,"error"):nothing}
        ${this.#transferNotice?alert(this.#ui,this.#transferNotice,"success"):nothing}
      `)}</section></div>`;
  }

  #set(key: string, def: Definition, value: Value | undefined, application?: Application): void {
    if (this.#busy) return;
    if (configTab(this.#tab) && !ownsPage(this.#tab, key)) return;
    const draft = this.#draft();
    const profile = draft.document;
    this.#errors.delete(key);
    const apply = def.application ?? "frontend";
    if (def.modes && !key.includes("@") && application === undefined) {
      for (const mode of ["light", "dark"] as const) {
        draft.edit(`${key}@${mode}`, undefined);
        this.#errors.delete(`${key}@${mode}`);
      }
    }
    const module = moduleOf(key);
    if (value !== undefined && module && !key.startsWith("module.")) {
      const stateKey = suspensionKey(module);
      const board = this.#previewDashboard ||
        (this.hass ?? runtime.hass)?.userData?.default_panel ||
        (this.hass ?? runtime.hass)?.systemData?.default_panel || this.#dashboards()[0]?.[0];
      const effective = resolveDeviceRaw(profile, board || undefined, this.#mode || runtime.mode);
      if (effective[stateKey] === true)
        draft.edit(stateKey, {value:false,apply:"frontend"});
    }
    draft.edit(key, value === undefined ? undefined : { value, apply });
    // Invalid text is only a transient edit, not a saved preference. Discard
    // errors belonging to controls made inaccessible by this parent change.
    const updated=resolveDeviceRaw(draft.document,this.#previewDashboard||this.#dashboards()[0]?.[0],this.#mode||runtime.mode);
    for(const error of this.#errors.keys()){
      const owner=moduleOf(error);
      if(owner&&(updated[suspensionKey(owner)]===true||!settingVisible(error.split("@")[0]!,{values:updated})))this.#errors.delete(error);
    }
    if (!this.#conflict) this.#notice = "";
    if(this.#sliderPointer!==undefined)this.#sliderDraft=draft;
    this.#scheduleSave(draft,def.type==="number"||def.type==="length"?(this.#sliderPointer!==undefined?-1:300):def.type==="icons"||def.type==="colors"?450:0);
    this.requestUpdate();
  }

  #scheduleSave(draft: Draft, delay=0, after?:()=>Promise<void>) {
    if(draft.dirty||after||autosave.has(draft))autosave.schedule(draft,delay,document=>!this.#hasCssCycles(document),after);
  }

  async #resetDevice(): Promise<void> {
    if(this.#busy)return;
    this.#busy=true;this.requestUpdate();
    try{
      if(!await autosave.settle())throw Error("Sauvegarde en attente");
      await runtime.resetAll();drafts.clear();this.#errors.clear();runtime.setPreview();
      this.#notice="Préférences de cet appareil réinitialisées.";
    }catch{this.#notice="Réinitialisation impossible. Réessayez.";}
    finally{this.#busy=false;this.requestUpdate();}
  }

  #startPreview(draft: Draft, path: string): void {
    if (!this.#canPreview(path)) return;
    const document = draft.documentFor(matchesTab(this.#tab));
    if (this.#hasCssCycles(document)) return;
    runtime.setPreview(document, path, pageLink(this.#tab, location.search));
    navigate(`/${path}`);
  }

  #canPreview(path: string): boolean {
    return !!path && !runtime.safe && runtime.snapshot.enabled && !this.#errors.size;
  }

  #hasCssCycles(document: import("../preferences").PreferenceDocument): boolean {
    const paths = new Set<string | undefined>([undefined, this.#dashboards()[0]?.[0]]);
    for (const path of paths) for (const mode of ["light", "dark"] as const) {
      const cycles = cssCycles(resolveDevice(document, path, mode));
      if (cycles.length) {
        this.#notice = "Référence CSS circulaire : " + cycles.join(", ");
        this.requestUpdate();
        return true;
      }
    }
    return false;
  }

  async #saverPreview(draft: Draft): Promise<void> {
    try {
      const { ScreenSaver } = await import("../screensaver/saver");
      if (!this.isConnected) return;
      this.#saver ??= new ScreenSaver();
      const mode=this.#mode||runtime.mode;
      const board=this.#previewDashboard||this.#dashboards()[0]?.[0];
      const values={...clockDefaults,"screensaver.clock":true,...resolveDevice(draft.document,board,mode)};
      if (!this.#saver.open(values, () => undefined, true,mode)) throw Error();
    } catch {
      this.#notice = "Cette fenêtre ne peut pas afficher l’aperçu de la veille.";
      this.requestUpdate();
    }
  }

  #inherit(key: string, def: Definition, lower: Values, native: Record<string, string>): string {
    const value = lower[key] ?? (key==="animations.duration"?160:key==="animations.sidebarItems"||key==="animations.settingsItems"||key==="title.visible"?true:undefined);
    if (value !== undefined) return formatted(value, def);
    return native[key] ?? "";
  }

  #footer(draft: Draft, section: string) {
    const state=autosave.status(draft);
    const failed=state==="error";
    const pending=state!=="saved"||this.#busy||!!this.#errors.size;
    const conflict=(autosave.error(draft) as {code?:string}|undefined)?.code==="conflict";
    const message=this.#errors.size?"Corrigez les réglages invalides.":failed?
      (conflict?"Les préférences locales ont changé dans un autre onglet.":"Échec de l’enregistrement."):this.#busy||state==="pending"?"Enregistrement…":this.#notice||"Modifications enregistrées";
    return html`<section class="module-footer auto-save" aria-label=${"Enregistrement · "+section} ?data-pending=${pending}>
      <div class="native-statusbar"><div class="save-status" role="status">${glyph(failed?"mdi:alert-circle-outline":pending?"mdi:cloud-upload-outline":"mdi:check-circle-outline")}<span>${message}</span></div>
        ${failed?html`<div class="actions">${nativeButton(this.#ui,conflict?"Réessayer avec la dernière version":"Réessayer",()=>void autosave.retry(draft))}
          ${nativeButton(this.#ui,"Abandonner les changements",()=>this.#confirm("Abandonner les changements","Les modifications locales non enregistrées seront perdues.",()=>autosave.discard(draft)))}</div>`:nothing}
      </div></section>`;
  }

  #resetGroups(draft: Draft, groups: readonly string[], label = "Réinitialiser ce groupe", module?: ModuleId) {
    const belongs = module ? (key:string)=>owns(module,key) : matchesTab(this.#tab);
    const matches = (key: string) => belongs(key) && groups.includes(setting(key)?.group ?? "");
    const keys = Object.keys(draft.document.entries).filter(matches);
    if (!keys.length && ![...this.#errors.keys()].some(matches)) return nothing;
    return cardAction(this.#ui,label,()=>this.#confirm(label,"Les réglages de cette section seront réinitialisés.",()=>{
      draft.reset(keys);
      if (groups.includes("État du module") && configTab(this.#tab)) {
        const key = suspensionKey(module??this.#tab);
        draft.edit(key,{value:true,apply:"frontend"});
      }
      for (const key of this.#errors.keys()) if (matches(key)) this.#errors.delete(key);
      this.#scheduleSave(draft);
      this.requestUpdate();
    }));
  }

  #moduleCard(content: ReturnType<typeof html>, actions?: import("lit").TemplateResult | typeof nothing) {
    return card(this.#ui,html`<div class="module-card-content">${content}</div>${actions&&actions!==nothing?html`<div class="card-actions mha-card-actions">${actions}</div>`:nothing}`);
  }

  #palette(draft: Draft, values: Values, mode: Mode) {
    const selected = (preset: Values) => Object.entries(preset).every(([key, value]) => values[key] === value);
    const apply = (light: Values, dark: Values) => {
      for (const colorMode of this.#mode ? [this.#mode] : ["light", "dark"] as const) {
        for (const [key, value] of Object.entries(colorMode === "light" ? light : dark)) {
          this.#set(`${key}@${colorMode}`, definitions[key]!, value);
        }
      }
    };
    return html`<section class="module-section palette-section" aria-labelledby="palette-title">${this.#moduleCard(html`
        <div class="section-title">
          <div><h2 id="palette-title">Palette</h2><p class="description">Des nuances accordées, du fond aux accents.</p></div>
          <div class="native-mode-select">${nativeSelect(this.#ui,{id:"palette-mode",label:"Mode de couleur",value:this.#mode||"both",choices:[{value:"both",label:"Les deux"},{value:"light",label:"Clair"},{value:"dark",label:"Sombre"}],changed:value=>{this.#mode=value==="both"?"":value as Mode;this.requestUpdate();}})}</div>
        </div>
        <div class="preset-grid">
          ${palettes.map(preset => {
            const colors=preset[mode];
            const sample=styleMap({"--tile-surface":String(colors["palette.background"]),"--tile-card":String(colors["palette.card"]),"--tile-ink":String(colors["palette.primary"]),"--tile-accent":String(colors["palette.accent"]),"--tile-text":String(colors["palette.text"])});
            return presetButton(this.#ui,preset.name,html`<span class="palette-tile" style=${sample}><span class="palette-sample" aria-hidden="true"><i></i><i></i><i></i></span><span class="preset-name">${preset.name}</span></span>`,selected(colors),()=>apply(preset.light,preset.dark),"preset palette-preset");
          })}
        </div>
        ${expansion(this.#ui,"Créer à partir d’une couleur",html`<div class="seed-row">
          <span>Couleur de départ</span><button type="button" id="palette-seed" class="visual-color-swatch" aria-label="Couleur de départ"
          @click=${()=>{this.#dialog={kind:"color",key:"palette-seed",def:{...definitions["palette.primary"]!,label:"Couleur de départ"},raw:this.#seed,inherited:this.#seed,seed:true};this.requestUpdate();}}>
          <span style=${styleMap({backgroundColor:this.#seed})}></span></button>
          ${nativeButton(this.#ui,"Générer une palette",()=>{const light=generatePalette(this.#seed,"light"),dark=generatePalette(this.#seed,"dark");if(light&&dark)apply(light,dark);})}
        </div>`,this.#seedExpanded,value=>{this.#seedExpanded=value;this.requestUpdate();})}

      `,this.#resetGroups(draft,["Palette"],"Réinitialiser la palette"))} </section>`;
  }

  #shapes(draft: Draft, values: Values) {
    const selected = shapes.findIndex(shape => shapeKeys.every((key,index)=>!owns("shapes",key)||values[key]===shapeValues(shape)[index]));
    // A custom combination is not a preset. Park the thumb at the middle
    // without changing any values, and allow applying that level explicitly.
    const level = selected < 0 ? 1 : selected;
    const apply = (index:number) => {
      const shape = shapes[index];
      if (!shape) return;
      const radii = shapeValues(shape);
      shapeKeys.forEach((key,i)=>{if(owns("shapes",key))this.#set(key,definitions[key]!,radii[i]);});
    };
    const sample = styleMap({
      "--demo-card":String(values["shape.cards"] ?? "var(--ha-card-border-radius,12px)"),
      "--demo-button":String(values["shape.buttons"] ?? "var(--ha-button-border-radius,999px)"),
      "--demo-tile":String(values["shape.tiles"] ?? "var(--ha-card-border-radius,12px)"),
    });
    return html`<section class="module-section" aria-labelledby="shapes-title">${this.#moduleCard(html`
      <div class="section-title"><div><h2 id="shapes-title">Formes</h2><p class="description">L’arrondi des cartes et des commandes.</p></div></div>
      <div class="shape-sample" aria-hidden="true" style=${sample}>
        <span class="shape-demo-card"><i></i><span class="shape-demo-actions"><b></b><b></b></span></span><span class="shape-demo-tile"><i></i><b></b></span>
      </div>
      <div class="shape-selector">
        ${nativeSlider(this.#ui,{id:"shape-preset",label:"Formes · "+(selected<0?"Personnalisé":shapes[level]!.name),min:0,max:2,step:1,value:level,tooltip:false,changed:apply})}
        <div class="shape-marks" aria-hidden="true">${shapes.map((shape,index)=>html`<span ?data-selected=${selected===index}>${shape.name}</span>`)}</div>
        <div class="shape-preset-status"><span role="status">${selected<0?"Personnalisé":shapes[level]!.name}</span>
          ${selected<0?nativeButton(this.#ui,"Appliquer Équilibré",()=>apply(1)):nothing}
        </div>
      </div>

    `,this.#resetGroups(draft,["Formes"],"Réinitialiser les formes"))}</section>`;
  }

  #advanced(draft: Draft, values: Values, inherited: Values) {
    const entries = draft.document.entries;
    const found = new Map((this.#variables ??= discoverVariables(runtime.tokens)).map(item => [item.name, item]));
    for (const key of [...Object.keys(entries), ...Object.keys(values)]) {
      const name = cssNameForKey(key);
      if (name && !found.has(name)) found.set(name, { name, origin: "Personnalisée", inherited: "", declared: "", mapped: mappedVariables.get(name) ?? [] });
    }
    const search = this.#variableSearch.trim().toLowerCase();
    const rows = [...found.values()].filter(item => {
      const key = variableKey(item.name);
      const mapped = directPreference(item.name);
      const modified = [key, ...(mapped ? [mapped] : [])].some(base => [base, base + "@light", base + "@dark"].some(id => Object.hasOwn(entries, id)));
      return (!search || item.name.toLowerCase().includes(search)) &&
        (!this.#variableOrigin || item.origin === this.#variableOrigin) && (!this.#variableModified || modified);
    }).sort((a, b) => a.name.localeCompare(b.name));
    const edit = (name: string, raw: string) => {
      const value = raw.trim();
      const mapped = directPreference(name);
      const def = mapped ? setting(mapped)! : undefined;
      if (mapped && def && (!value || validValue(def, value))) {
        const module = moduleOf(mapped)!;
        // Do not save another module implicitly: transfer to its own draft.
        this.#changeTab(module);
        this.#set(mapped + (def.modes && this.#mode ? "@" + this.#mode : ""), def, value || undefined);
        this.#notice = "Variable liée modifiée dans son module. Enregistrez pour appliquer.";
        return;
      }
      const base = variableKey(name);
      const key = base + (this.#mode ? "@" + this.#mode : "");
      const definition = setting(key);
      if (!definition || (value && !validValue(definition, value))) {
        this.#errors.set(key, raw); this.requestUpdate(); return;
      }
      this.#set(key, definition, value || undefined);
    };
    return html`<section class="module-section" aria-label="Variables CSS">${this.#moduleCard(html`
      <h2>Variables CSS</h2>
      <p class="description">Les variables sont détectées sur les surfaces ouvertes accessibles. Les déclarations masquées, feuilles inaccessibles et Shadow DOM fermés ne sont pas exhaustivement inspectables.</p>
      <div class="form-grid">
        ${nativeInput(this.#ui,{id:"variable-search",label:"Rechercher",placeholder:"Rechercher une variable",value:this.#variableSearch,changed:value=>{this.#variableSearch=value;this.#variableLimit=60;this.requestUpdate();}})}
        ${nativeSelect(this.#ui,{id:"variable-origin",label:"Origine",value:this.#variableOrigin||"__all__",choices:[{value:"__all__",label:"Toutes"},...[...new Set([...found.values()].map(item=>item.origin))].sort().map(value=>({value,label:value}))],changed:value=>{this.#variableOrigin=value==="__all__"?"":value;this.requestUpdate();}})}
        ${nativeSelect(this.#ui,{id:"variable-mode",label:"Variante",value:this.#mode||"both",choices:[{value:"both",label:"Les deux"},{value:"light",label:"Clair"},{value:"dark",label:"Sombre"}],changed:value=>{this.#mode=value==="both"?"":value as Mode;this.requestUpdate();}})}
        ${nativeToggle(this.#ui,{id:"variable-modified",label:"Personnalisées seulement",value:this.#variableModified,changed:value=>{this.#variableModified=value;this.requestUpdate();}},true)}
      </div>
      <div class="special-add">
        ${nativeInput(this.#ui,{id:"new-variable",label:"Nom de la nouvelle variable",placeholder:"--ma-variable",value:this.#newVariable,changed:value=>{this.#newVariable=value;this.requestUpdate();}})}
        ${nativeButton(this.#ui,"Ajouter",()=>{const name=this.#newVariable.trim();this.#variables=[...(this.#variables??[]).filter(item=>item.name!==name),{name,origin:"Personnalisée",declared:"",inherited:"",mapped:mappedVariables.get(name)??[]}];this.#variableSearch=name;this.#variableOrigin="";this.#variableModified=false;this.#newVariable="";this.requestUpdate();},!validCssName(this.#newVariable.trim()))}
        ${nativeButton(this.#ui,"Actualiser la détection",()=>{this.#variables=discoverVariables(runtime.tokens);this.requestUpdate();})}
      </div>
      <small>${rows.length} variables · tri alphabétique</small>
      <div class="variable-list">${rows.slice(0,this.#variableLimit).map(item=>{
        const base=variableKey(item.name),key=base+(this.#mode?"@"+this.#mode:""),mapped=directPreference(item.name);
        const mappedKey=mapped&&mapped+(this.#mode&&setting(mapped)?.modes?"@"+this.#mode:"");
        const advanced=entries[key],typed=mappedKey?entries[mappedKey]:undefined,current=advanced??typed;
        const effective=values[base]??(mapped?values[mapped]:undefined)??item.inherited;
        const lower=inherited[base]??(mapped?inherited[mapped]:undefined)??item.inherited;
        return card(this.#ui,html`<div class="special-row" data-variable=${item.name}>
          <strong>${item.name}</strong><small>${item.origin}${item.mapped.length?" · "+item.mapped.map(id=>definitions[id]?.label??id).join(" / "):""}</small>
          ${nativeInput(this.#ui,{id:"css-"+item.name,label:item.name,value:this.#errors.get(key)??String(current?.value??""),placeholder:String(lower??""),invalid:this.#errors.has(key),commitOnChange:true,changed:value=>edit(item.name,value)})}
          <div class="actions"><small>Effective (résolution) : ${String(effective||"—")}</small>
            ${typeof effective==="string"&&/^#[0-9a-f]{3,8}$/i.test(effective)?html`<span class="variable-swatch" style=${styleMap({backgroundColor:effective})}></span>`:nothing}
          </div>
          ${this.#errors.has(key)?alert(this.#ui,"Valeur CSS refusée.","error"):nothing}
          ${mapped?html`<small>Une valeur typée est enregistrée dans son module d'origine.</small>`:item.mapped.length?html`<small>Variable composite : la surcharge avancée peut influencer les réglages graphiques; les styles locaux du composant peuvent rester prioritaires.</small>`:nothing}
        </div>`);
      })}</div>
      ${rows.length>this.#variableLimit?nativeButton(this.#ui,"Afficher davantage",()=>{this.#variableLimit+=60;this.requestUpdate();}):nothing}
      <p class="description">La validation syntaxique ne garantit pas la compatibilité avec chaque composant. Les URL littérales et les constructions non autorisées sont refusées.</p>
    `,this.#resetGroups(draft,["Avancé"],"Réinitialiser les variables CSS"))}</section>`;
  }

  #settings(tab: ConfigTab, draft: Draft) {
    const profile = draft.documentFor(matchesTab(tab));
    const board = this.#dashboards();
    const hass = this.hass ?? runtime.hass;
    const defaultBoard = hass?.userData?.default_panel || hass?.systemData?.default_panel || "home";
    const preferredBoard = this.#previewDashboard ||
      (board.find(([id]) => id === defaultBoard) ?? board.find(([id]) => id === "lovelace") ?? board[0])?.[0] || "";
    const mode = this.#mode || runtime.mode;
    const inherited: Values = {};
    const effectiveValues = resolveDevice(profile, preferredBoard || undefined, mode);
    const storedValues = resolveDeviceRaw(profile, preferredBoard || undefined, mode);
    const values = {...effectiveValues,...Object.fromEntries(Object.entries(storedValues).filter(([key])=>ownsPage(tab,key)&&!key.startsWith("module.")))};
    const saverValues:Values=tab==="screensaver"?saverTheme({...clockDefaults,"screensaver.clock":true,...values},mode,runtime.mode):values;
    const stateKey = suspensionKey(tab);
    const moduleSuspended = storedValues[stateKey] === true;
    const moduleTitle = moduleSuspended ? "Activer ce module" : "Désactiver ce module";
    const setSuspension = (value:boolean|undefined) => this.#set(stateKey,definitions[stateKey]!,value,"frontend");
    const observed=runtime.visualInheritance(preferredBoard,mode);
    const native = {...observed,...inheritedAppearance(runtime.tokens, values)};
    // Observations are presentation only. Never feed them into the preference
    // resolver or save them with the draft.
    const visualDefaults: Values = {};
    for(const [key,raw] of Object.entries(observed)){
      const def=definitions[key];
      if(!def||raw==="Variable"||key==="charts.fill"&&effectiveValues["charts.style"]==="filled"||
        key==="gauges.thickness"&&effectiveValues["gauges.style"]!==undefined&&effectiveValues["gauges.style"]!=="native")continue;
      const value=def.type==="boolean"?raw==="Oui"?true:raw==="Non"?false:undefined:
        def.type==="number"?Number(raw):raw;
      if(value!==undefined&&(def.type==="color"&&displayColor(raw)||validValue(def,value)))visualDefaults[key]=value;
    }
    const visualPreviewValues={...visualDefaults,...effectiveValues};
    const visibility={values:saverValues,native};
    const activePage=pageModules(tab).some(id=>storedValues[suspensionKey(id)]!==true);

    const field = (key: string, def: Definition) => {
      const entryKey = this.#mode && def.modes ? `${key}@${this.#mode}` : key;
      const general = profile.entries[key];
      const resettable = !!def.modes && !this.#mode && (!!profile.entries[`${key}@light`] || !!profile.entries[`${key}@dark`]);
      const fallbackValues={...saverValues};delete fallbackValues[key];
      const clockInherited:Value|undefined=key==="screensaver.backgroundMode"?backgroundMode(fallbackValues):
        key==="screensaver.clockColorSource"?clockColorSource(fallbackValues):
        key==="screensaver.gradientSource"?gradientSource(fallbackValues):
        key==="screensaver.clockColor"?clockPalette(fallbackValues)[1]:
        key==="screensaver.clockAccent"?clockPalette(fallbackValues)[2]:
        key==="screensaver.dim"?saverDim(fallbackValues):clockDefaults[key];
      const inheritedValue = clockInherited!==undefined?formatted(clockInherited,def):def.modes && general && this.#mode ? formatted(general.value, def) :
        resettable ? formatted(values[key], def) : key === "native.calendar" && !profile.entries[entryKey] && values[key] !== undefined ? formatted(values[key], def) : this.#inherit(key, def, inherited, native);
      const imageScope=JSON.stringify([profile.owner,profile.dashboard,entryKey,hass?.user?.id]);
      const control=controlRow({
        ui:this.#ui, hass,
        imageScope,
        setImage:(value,uploaded)=>{
          if(!sameKey(this.#draft().document,profile)||this.#tab!==tab)return;
          this.#set(entryKey,def,value);
          if(uploaded&&value){const kind=key==="screensaver.image"?"screensaver.backgroundMode":key.replace(/\.image$/,".kind");if(definitions[kind])this.#set(kind,definitions[kind]!,"image");}
        },
        openColor:def.type==="color"?()=>{this.#dialog={kind:"color",key:entryKey,def,raw:String(profile.entries[entryKey]?.value??""),inherited:inheritedValue};this.requestUpdate();}:undefined,
        id: entryKey, entry: key==="screensaver.backgroundMode"&&saverValues["screensaver.clock"]===false&&profile.entries[entryKey]?.value==="original"?undefined:profile.entries[entryKey],
        def: key==="screensaver.backgroundMode"&&saverValues["screensaver.clock"]===false?{...def,choices:def.choices?.filter(choice=>choice!=="original")}:def, inherited: inheritedValue, raw: this.#errors.get(entryKey),
        description: descriptions[key], resettable, dashboards: board,
        set: (value) => this.#set(entryKey, def, value),
        invalid: (raw) => { this.#errors.set(entryKey, raw); this.requestUpdate(); },
      });
      return def.type==="image"?keyed(imageScope,control):control;
    };

    const gallery=()=>html`<div class="clock-gallery" aria-label="Galerie des cadrans">
      <p class="description">Quinze designs · aperçu à l’heure actuelle. La palette et le fond artistique peuvent être personnalisés.</p>
      <div class="visual-catalog clock-catalog">${clockfaces.map(([id,label])=>{
        const sample:Values={...saverValues,"screensaver.clockStyle":id};
        if(!profile.entries["screensaver.dim"])delete sample["screensaver.dim"];
        const bg=saverBackground(sample);
        const blur=bg.blur/4,backdrop=bg.backdropBlur/4;
        return presetButton(this.#ui,label,html`<div class="clockface-sample">
          ${bg.translucent?html`<span class="clockface-context" style=${styleMap({filter:"blur("+backdrop+"px)",inset:-Math.ceil(backdrop*3)+"px"})}></span>`:nothing}
          <span class="clockface-backdrop" style=${styleMap({background:bg.background,opacity:String(bg.opacity),filter:"blur("+blur+"px)",inset:-Math.ceil(blur*3)+"px"})}></span>
          <span class="clockface-veil" style=${styleMap({backgroundColor:"rgb(0 0 0 / "+bg.dim+"%)"})}></span>
          ${renderClockface(sample,new Date(),hass)}
        </div><span class="preset-name">${label}</span>`,faceOf(saverValues)===id,()=>this.#set("screensaver.clockStyle",definitions["screensaver.clockStyle"]!,id));
      })}</div>
    </div>`;
    const fields = (group: string, exclude?: string) => Object.entries(definitions)
      .filter(([key, def]) => ownsPage(tab, key) && def.group === group && key !== exclude &&
        !["charts.style", "gauges.style","screensaver.clockStyle"].includes(key) &&
        settingVisible(key,visibility))
      .map(([key, def]) => field(key, def));
    const saverFields=(keys:readonly string[])=>keys.filter(key=>settingVisible(key,visibility)).map(key=>field(key,definitions[key]!));
    const saverSection=(name:string,keys:readonly string[])=>html`<section class="module-section saver-settings-section" aria-label=${name}>${this.#moduleCard(html`<h2>${name}</h2><div class="native-settings">${saverFields(keys)}</div>`)}</section>`;
    const saverSettings=()=>html`
      <section class="module-section saver-settings-section" aria-label="Cadrans">${this.#moduleCard(html`
        <h2>Cadrans</h2>
        <div class="native-settings">${saverFields(["screensaver.clock"])}
          ${saverValues["screensaver.clock"]!==false?html`${gallery()}${saverFields(["screensaver.clockAnimated","screensaver.clockColorSource","screensaver.clockPalette","screensaver.clockColor","screensaver.clockAccent","screensaver.clockSize","screensaver.clockOpacity","screensaver.clockPosition"])}`:nothing}
        </div>
      `)}</section>
      ${saverSection("Arrière-plan",["screensaver.backgroundMode","screensaver.gradientSource","screensaver.color","screensaver.end","screensaver.image","screensaver.backgroundTransparency","screensaver.blur","screensaver.dim"])}
      ${saverValues["screensaver.clock"]!==false?saverSection("Infos",["screensaver.clockFormat","screensaver.clockDate","screensaver.clockWeather","screensaver.clockWeatherEntity"]):nothing}
    `;
    const groupSection = (group: string, name = group) => html`<section class="module-section" aria-label=${name}>${this.#moduleCard(html`
      <h2>${name}</h2>
      ${group === "Palette" && !this.#mode ? html`<p class="description">Une couleur choisie ici s’applique aux deux modes.</p>` : nothing}
      ${group === "Graphiques" ? html`<p class="description">L’agrégation regroupe les échantillons numériques compatibles dans des intervalles de temps, indépendamment du style. Les heures indiquent le centre de l’intervalle. Les graphiques statistiques à barres natifs et les séries complexes conservent leurs valeurs d’origine.</p>` : nothing}
      <div class="native-settings">${fields(group)}</div>

    `,this.#resetGroups(draft,[group]))}</section>`;
    const combined = tab==="header"||tab==="tabs";
    const combinedSection = (id:"header"|"tabs") => {
      const state = suspensionKey(id);
      const suspended = storedValues[state] === true;
      return html`<section class="module-section" aria-label=${modules[id].label}>${this.#moduleCard(html`
        <div class="module-state"><h2>${modules[id].label}</h2>
          <div class="module-state-actions">${nativeToggle(this.#ui,{
            id:id==="header"?"module-suspension":"tabs-module-suspension",
            label:modules[id].label,value:!suspended,
            changed:active=>this.#set(state,definitions[state]!,!active,"frontend")
          })}</div>
        </div>
        ${suspended?nothing:html`<div class="native-settings">${modules[id].groups.map(group=>fields(group))}</div>`}
      `,suspended?nothing:this.#resetGroups(draft,[...modules[id].groups,"État du module"],id==="header"?"Réinitialiser l’en-tête":"Réinitialiser les onglets",id))}</section>`;
    };
    const shortcuts = (path:string,name:string)=>cardAction(this.#ui,name,()=>this.#startPreview(draft,path),!this.#canPreview(path));
    return html`<div class="layout" ?data-module-inactive=${!activePage}>
      <div class="settings-column">
        ${combined?nothing:html`<section class="module-section" aria-label="État du module">${this.#moduleCard(html`<div class="module-state">
          <h2>${moduleTitle}</h2>
          <div class="module-state-actions">
            ${nativeToggle(this.#ui,{id:"module-suspension",label:modules[tab].label,value:!moduleSuspended,changed:active=>setSuspension(!active)})}
          </div>
        </div>${tab==="screensaver"&&!moduleSuspended?html`<div class="native-settings">${saverFields(["screensaver.delay","screensaver.clockOled"])}</div>`:nothing}`)}</section>`}
        ${!moduleSuspended&&tab==="palette"?this.#palette(draft,values,mode):nothing}
        ${!moduleSuspended&&tab==="shapes"?this.#shapes(draft,values):nothing}
        ${!moduleSuspended&&(tab==="charts"||tab==="gauges")?html`<section class="module-section" aria-label="Style de représentation">${this.#moduleCard(html`
          <h2>Style de représentation</h2><p class="description">Sans surcharge, les composants Home Assistant conservent leur rendu. Les miniatures utilisent des données de démonstration.</p>
          <div class="visual-catalog">${(tab==="charts"?chartStyles:gaugeStyles).map(([id,label])=>presetButton(this.#ui,label,html`${tab==="charts"?chartPreview(id):gaugePreview(id)}<span class="preset-name">${label}</span>`,(values[tab+".style"]??"native")===id,()=>this.#set(tab+".style",definitions[tab+".style"]!,id)))}</div>
        `)}</section>`:nothing}
        ${combined?["header","tabs"].map(id=>combinedSection(id as "header"|"tabs")):moduleSuspended?nothing:tab==="screensaver"?saverSettings():tab==="advanced"?this.#advanced(draft,values,inherited):modules[tab].groups.map(group=>groupSection(group,group==="Palette"?"Couleurs individuelles":group==="Formes"?"Rayons individuels":group))}
        ${combined||moduleSuspended?nothing:(()=>{const reset=this.#resetGroups(draft,[...modules[tab].groups,"État du module"],"Réinitialiser ce module");return reset===nothing?nothing:html`<div class="mha-module-actions">${reset}</div>`;})()}
      </div>
      <aside class="preview" aria-label="Aperçu et enregistrement">${activePage?html`<section class="module-section preview-content" aria-label="Aperçu des réglages">${this.#moduleCard(html`
        <div class="section-title"><h2>${tab==="screensaver"?"Aperçu de l’écran de veille":"Aperçu"}</h2>${tab!=="screensaver"?html`<small>Exemple · ${mode==="dark"?"Sombre":"Clair"}</small>`:nothing}</div>
        ${tab==="charts"?html`<div class="visual-live"><small>Température du séjour · démonstration</small><strong>28 °C</strong>${chartPreview(String(effectiveValues["charts.style"]??"native"),visualPreviewValues,true)}</div>`:
          tab==="gauges"?html`<div class="visual-live"><small>Humidité du séjour · démonstration</small>${gaugePreview(String(effectiveValues["gauges.style"]??"native"),visualPreviewValues,this.#demoGauge)}
          <span>Valeur de démonstration · ${this.#demoGauge}%</span>${nativeSlider(this.#ui,{id:"demo-gauge",label:"Valeur de démonstration",min:0,max:100,value:this.#demoGauge,changed:value=>{this.#demoGauge=value;this.requestUpdate();}})}</div>`:
          tab!=="screensaver"?appearancePreview(effectiveValues,mode,runtime.mode):nothing}
        <div class="try">
          ${tab==="charts"||tab==="gauges"?html`<small>${Object.keys(observed).some(key=>key.startsWith(tab+"."))?"Valeurs natives : dernière vue observée du dashboard d’essai.":"Valeurs natives non observées. Visitez le dashboard d’essai, puis revenez."}</small>`:nothing}
          ${tab==="screensaver"?html`<p class="description">La veille s’active dans toute l’interface Home Assistant après le délai d’inactivité. Aucun panneau n’est masqué. Les réglages restent propres à ce navigateur.</p>`:html`
            ${nativeSelect(this.#ui,{id:"preview-dashboard",label:"Dashboard d’essai",value:preferredBoard,choices:board.map(([value,label])=>({value,label})),changed:value=>{this.#previewDashboard=value;this.requestUpdate();}})}
          `}
        </div>
      `,tab==="screensaver"?cardAction(this.#ui,"Aperçu de la veille",()=>void this.#saverPreview(draft)):html`
        ${shortcuts(preferredBoard,"Essayer sur le dashboard")}
        ${nativePages.filter(([id])=>(this.hass??runtime.hass)?.panels?.[id]).map(([id,name])=>shortcuts(id,`Essayer dans ${name}`))}
      `)}</section>`:nothing}
        ${this.#footer(draft, tabName(tab))}
      </aside>
    </div>`;
  }

  #diagnostics() {
    return html`
      <dl class="diag">
        <dt>Home Assistant</dt><dd>${this.hass?.config?.version ?? "Inconnu"}</dd>
        <dt>Préférences</dt><dd>${runtime.loaded ? "Locales · cet appareil" : "Indisponibles"}</dd>
        <dt>Mode de couleur</dt><dd>${runtime.mode === "dark" ? "Sombre" : "Clair"}</dd>
        <dt>Veille native de l’écran</dt><dd>${"wakeLock" in navigator ? "API disponible" : "API indisponible"}</dd>
        <dt>Éléments en Shadow DOM</dt><dd>${"attachShadow" in Element.prototype ? "Pris en charge" : "Indisponibles"}</dd>
        ${[...runtime.diagnostics].map(([feature, state]) => html`<dt>${feature}</dt><dd>${state}</dd>`)}
      </dl>
      <h2>Compatibilité des composants</h2>
      <dl class="diag">${Object.entries(this.#ui.snapshot()).map(([name,status])=>html`<dt>${name}</dt><dd>${status==="native"?"Natif":status==="loading"?"Chargement":"Secours"}</dd>`)}</dl>
      <div class="actions">
        ${nativeButton(this.#ui,runtime.safe?"Réactiver dans cet onglet":"Suspendre dans cet onglet",()=>runtime.setSafe(!runtime.safe))}
        ${nativeButton(this.#ui,runtime.snapshot.enabled?"Suspendre sur cet appareil":"Réactiver sur cet appareil",()=>{
          const enabled=!runtime.snapshot.enabled;
          this.#confirm(enabled?"Réactiver MHA":"Suspendre MHA","Ce réglage concerne uniquement ce navigateur.",async()=>{
            try{await runtime.setGlobal(enabled);this.#notice="Interrupteur général mis à jour.";}
            catch{this.#notice="Impossible de modifier l’interrupteur général.";}
            this.requestUpdate();
          });
        },!runtime.loaded)}
        ${nativeButton(this.#ui,"Réinitialiser cet appareil",()=>this.#confirm("Réinitialiser cet appareil","Toutes les personnalisations locales seront effacées. Les autres appareils ne seront pas modifiés.",()=>void this.#resetDevice()),!runtime.loaded||this.#busy)}
      </div>
      <p class="description">Pour désactiver MHA dans un onglet depuis n’importe quelle page, ajoutez <code>?mha_safe=1</code> à son adresse.</p>
      <p role="status">${this.#notice}</p>
    `;
  }

  #link(tab: Exclude<Tab, "home">, status?: string) {
    const info = pageInfo(tab);
    const href = pageLink(tab, location.search);
    const description = [info.description,status].filter(Boolean).join(" · ");
    const click = (event: MouseEvent) => {
      if (!plainNavigation(event)) return;
      event.preventDefault();
      this.#changeTab(tab);
    };
    return this.#ui.available("ha-list-item-button") ? html`<ha-list-item-button data-mha-page=${tab}
      .headline=${info.label} .supportingText=${description} .wrapSupportingText=${true} .href=${href} @click=${click}>
      <span slot="start" class="module-icon" aria-hidden="true">${glyph(info.icon)}</span>
      <span slot="headline">${info.label}</span>
      <span slot="supporting-text">${description}</span>
      <ha-icon slot="end" .icon=${"mdi:chevron-right"} aria-hidden="true"></ha-icon>
    </ha-list-item-button>` : html`<a class="module-link" data-mha-page=${tab} href=${href} @click=${click}>
      <span class="module-icon" aria-hidden="true">${glyph(info.icon)}</span><span><strong>${info.label}</strong><small>${description}</small></span>${glyph("mdi:chevron-right")}
    </a>`;
  }

  #library() {
    const status = (id: ModuleId) => {
      const key = this.#key;
      const saved = getDocument(runtime.documents, key);
      const ids=pageModules(id);
      const count = Object.keys(saved.entries).filter(entry => ownsPage(id,entry) && !ids.some(module=>entry===suspensionKey(module))).length;
      const states=resolveDeviceRaw(saved, this.#previewDashboard || this.#dashboards()[0]?.[0], runtime.mode);
      const suspended=ids.every(module=>states[suspensionKey(module)]===true);
      const partial=ids.length>1&&!suspended&&ids.some(module=>states[suspensionKey(module)]===true);
      const dirty = drafts.get(keyOf(key))?.dirtyFor(entry => ownsPage(id, entry));
      return dirty ? "Brouillon" : suspended ? "Suspendu" : partial ? "Partiellement actif" : count ? `${count} réglage(s) personnalisé(s)` : undefined;
    };
    return html`<div class="native-library" aria-label="Sections de Theme Park">
      ${groups.map(group => {
        const rows=group.pages.filter(id=>!configTab(id)||availableModules().includes(id)).map(id=>this.#link(id,configTab(id)?status(id):undefined));
        const list=this.#ui.available("ha-list-nav") ? html`<ha-list-nav .ariaLabel=${group.label}>${rows}</ha-list-nav>` : html`<nav class="native-list-fallback" aria-label=${group.label}>${rows}</nav>`;
        return html`<section aria-label=${group.label}><h2 class="category-title">${group.label}</h2>${card(this.#ui,list)}</section>`;
      })}
    </div>`;
  }

  protected render() {
    const tab = this.#tab;
    const draft = this.#draft();
    const title = tab === "home" ? "Theme Park" : tabName(tab);
    const back = this.#ui.available("ha-icon-button") ? html`<ha-icon-button slot="navigationIcon" .label=${"Retour à Theme Park"} @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</ha-icon-button>` :
      html`<button slot="navigationIcon" aria-label="Retour à Theme Park" @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</button>`;
    const content=html`<main aria-label="Réglages de Theme Park" class=${tab==="home"?"native-home":""}>
        ${configTab(tab) ? html`<p class="page-description">${pageInfo(tab).description}</p>` : nothing}
        ${autosave.failures.filter(f=>f!==draft||tab==="home"||tab==="diagnostic").map(f=>html`<ha-alert alert-type="warning">Une sauvegarde est en attente pour sur cet appareil.
          ${nativeButton(this.#ui,"Réessayer",()=>void autosave.retry(f))}
        </ha-alert>`)}
        ${runtime.safe ? alert(this.#ui,"Personnalisations suspendues dans cet onglet.","warning") : nothing}
        ${runtime.loaded && !runtime.snapshot.enabled ? alert(this.#ui,"L’interrupteur général suspend les personnalisations.","warning") : nothing}
        ${!runtime.loaded && tab !== "diagnostic" ? html`<p role="status">${runtime.failed ? "Les préférences sont indisponibles. Rechargez la page pour réessayer." : "Chargement des préférences locales…"}</p>` :
          configTab(tab) ? this.#settings(tab, draft) : tab === "home" ? this.#library() : tab === "transfer" ? this.#transfer(draft) : html`<section class="module-section wide">${this.#moduleCard(this.#diagnostics())}</section>`}
        ${runtime.loaded && tab === "transfer" ? this.#footer(draft, tabName(tab)) : nothing}
      </main>`;
    return html`<div class="shell" data-mode=${runtime.mode} ?data-narrow=${this.narrow}>
      ${this.#ui.available("ha-top-app-bar-fixed") ? html`<ha-top-app-bar-fixed .narrow=${this.narrow}>
        ${tab !== "home" ? back : nothing}<h1 slot="title">${title}</h1>${content}
      </ha-top-app-bar-fixed>` : html`<header class="native-fallback-header">${tab !== "home" ? back : html`<ha-menu-button></ha-menu-button>`}<h1>${title}</h1></header>${content}`}
    ${this.#specialDialog()}</div>`;
  }

}

customElements.define("mha-theme-park-editor", ThemeParkEditor);
