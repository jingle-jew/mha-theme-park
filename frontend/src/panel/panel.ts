import { observePreview } from "./preview-motion";
import { calendarColors, calendarKey, calendarPalette } from "../calendar-colors";
import { families,catalog,familyKey,styleFor,classify,type Family,type GaugeStyle } from "../adapters/gauges/classification";
import { chartDefaults } from "../modules/chart-defaults";
import { t, text, settingLabel, onLanguageChange, setLanguage, translateError } from "../i18n";
import { html, LitElement, nothing, type TemplateResult } from "lit";
import { watchPreviewScroll } from "../adapters/preview-scroll";
import { mobileLayout } from "../adapters/header";
import { ref } from "lit/directives/ref.js";
import { keyed } from "lit/directives/keyed.js";
import { styleMap } from "lit/directives/style-map.js";
import { Draft } from "../draft";
import { AutoSaveQueue } from "../autosave";
import { isDashboard, navigate, type Hass } from "../ha";
import { getDocument, resolveDevice, resolveDeviceRaw, deviceScope, sameKey, type DocumentKey } from "../preferences";
import { definitions, setting, validValue, type Application, type PreferenceMap, type Definition, type Mode, type Value, type Values } from "../registry";
import { availableModuleIds, moduleOf, modules, owns, suspensionKey, visualKeys, type ModuleId } from "../modules/registry";
import { exportYaml, makePreset, parsePreset, planImport, type Preset, type TransferChange } from "../modules/transfer";
import { cssNameForKey, validCssName } from "../advanced/validation";
import { cssCycles, directPreference, discoverVariables, mappedVariables, variableKey, type VariableInfo } from "../advanced/catalog";
import { runtime } from "../runtime";
import { inheritedAppearance } from "../adapters/inheritance";
import type { ScreenSaver } from "../screensaver/saver";
import { clockDefaults, clockPalette, clockfaces, faceOf, renderClockface, saverBackground } from "../screensaver/clockfaces";
import { backgroundMode, clockColorSource, gradientSource, saverDim } from "../screensaver/clockfaces/model";
import { saverTheme } from "../screensaver/theme";
import { generatePalette, palettes, readPaletteLibrary, writePaletteLibrary, paletteLibraryKey, samePalette, nextPaletteId, type SavedPalette } from "./palette";
import { sectionCards,cardKeys,visibleSections,rowLabel,type SettingsCard } from "./sections";
import { cardsPreview, controlsPreview, backgroundPreview, palettePreview, type DemoState } from "./contextual-previews";
import { chartStyles, chartPreview, gaugePreview } from "./visual-previews";
import { controlRow, formatted } from "./setting-control";
import { settingVisible } from "./visibility";
import { panelStyles } from "./styles";
import { NativeCompatibility } from "./native/compatibility";
import { card, alert, expansion, dialog } from "./native/surfaces";
import { sidebarReorderAction, sidebarTargets, settingsTargets, type IconTarget } from "../adapters/icon-targets";
import { icon as nativeIcon, input as nativeInput, select as nativeSelect, slider as nativeSlider, button as nativeButton, toggle as nativeToggle, multiline as nativeMultiline, presetButton, cardAction } from "./native/controls";
import { parseHexColor, formatHexColor, paletteSwatches } from "./native/color-editor";
import type { Rgb } from "./native/controls";
import "./native/color-sliders";
import { displayColor } from "./color";
import { groups, pageFromPath, pageInfo, pageLink, pageModules, ownsPage, plainNavigation, type PageId } from "./navigation";

const tabNames = { home: "Studio", transfer: "Import / export", diagnostic: "Diagnostics" };

const descriptions: Record<string, string> = {
  "screensaver.backgroundMode": "The original background follows the clock face design. Other backgrounds are independent.",
  "screensaver.gradientSource": "The active MHA palette generates the gradient automatically. Custom retains your two colors.",
  "screensaver.clockColorSource": "Clock colors can follow the MHA theme or be customized independently of the background.",
  "screensaver.blur": "Blurs the background and, when translucent, the Home Assistant interface behind it. The clock remains sharp.",
  "screensaver.backgroundTransparency": "At 0%, the background disappears to reveal Home Assistant. The clock retains its own opacity.",
  "charts.barInterval": "Automatic adjusts the sample count to the chart size and time range. Automatic is the default. None disables aggregation.",
  "charts.barMethod": "Samples are averaged by default. Sum is suitable only for additive quantities per interval, not temperatures, instantaneous power or cumulative counters.",
  "charts.barSpacing": "Space between bar groups. Default: 30%. Recorder data is never modified.",
  "frame.enabled": "Separates the Home Assistant interface from the screen edges.",
  "sidebar.position": "Selects the side of the sidebar.",
  "sidebar.notificationsPosition": "Places the notification panel on either side of the screen.",
  "sidebar.notificationsFloating": "Detaches the notification panel and uses the sidebar colors, blur and geometry.",
  "sidebar.notificationsTransparent": "Shows notification cards in a compact, transparent column over the page.",
  "sidebar.floating": "Detaches the sidebar from the screen edges. On large screens, the header follows the page background by default.",
  "sidebar.title": "Replaces the Home Assistant title in the expanded sidebar. Up to 80 characters on one line.",
  "dialog.blur": "Softens the background when Home Assistant opens a dialog.",
  "dialog.brightness": "Darkens or brightens the background. At 100%, brightness is unchanged.",
  "dialog.surfaceBlur": "Blurs what is visible through the dialog surface.",
  "dialog.surfaceOpacity": "Reduce opacity to see blur through the surface.",
  "native.floatingHeader": "Detach the page header on wide screens. By default it follows the floating sidebar.",
  "native.floatingLists": "Places native list pages in one floating surface on wide screens.",
  "native.activity": "Adds surfaces and spacing to the original timeline.",
  "native.history": "Displays charts and their filters in separate panels.",
  "native.todo": "Styles the to-do list panel and its creation buttons.",
  "native.calendar": "Styles the calendar filters, navigation and buttons.",
  "native.mediaFloating": "Detaches the media player from the bottom edge of the Media page.",
  "native.settingsIcons": "Uses a soft tint of the theme accent color.",
  "native.collapsibleAlerts": "Collapses repairs and updates in Settings while retaining direct access to their pages.",
  "title.visible": "Shows the native title when available. Home Assistant replaces it with tabs on multi-view dashboards.",
  "header.actions": "Groups dashboard actions under a three-dot button.",
  "header.clock": "Shows the time at the end of the header. Select it to open notifications.",
  "tiles.slider": "OneUI rounds the Home Assistant slider. Material applies Material Design 3 styling to single-track sliders.",
};

const shapes = [
  { name: "Sharp", card: "8px", tile: "8px", button: "6px", chip: "6px", badge: "6px", field: "6px" },
  { name: "Balanced", card: "20px", tile: "18px", button: "14px", chip: "16px", badge: "16px", field: "12px" },
  { name: "Round", card: "30px", tile: "26px", button: "32px", chip: "32px", badge: "24px", field: "20px" },
];

const shapeKeys = ["shape.cards", "shape.tiles", "shape.buttons", "shape.chips", "shape.badges", "shape.fields"] as const;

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
function tabName(tab: Tab): string { return configTab(tab) ? pageInfo(tab).label : text(tabNames[tab]); }
function matchesTab(tab: Tab): (key: string) => boolean { return configTab(tab) ? key => ownsPage(tab, key) : () => true; }
const availableModules = () => availableModuleIds.filter(id => id === "advanced" || visualKeys(id).length > 0);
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
      (node.classList.contains("wallpaper-editor")||node.localName==="ha-slider"||(node.localName==="input"&&(node as HTMLInputElement).type==="range")))){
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
  #generatedPalette?: Omit<SavedPalette,"id"|"name">;
  #paletteActor?: string;
  #savedPalettes:SavedPalette[]=[];
  #paletteError=false;
  #paletteStorageChanged=(event:StorageEvent)=>{
    if(this.#paletteActor&&(event.key===null||event.key===paletteLibraryKey(this.#paletteActor)))this.#loadPalettes();
  };
  #loadPalettes(){
    try{this.#savedPalettes=this.#paletteActor?readPaletteLibrary(this.#paletteActor):[];this.#paletteError=false;}
    catch{this.#savedPalettes=[];this.#paletteError=true;}
    this.requestUpdate();
  }
  #editPalettes(actor:string,edit:(items:SavedPalette[])=>SavedPalette[]):boolean{
    if(actor!==this.#paletteActor||actor!==(this.hass??runtime.hass)?.user?.id)return false;
    try{
      const items=readPaletteLibrary(actor);
      const next=edit(items);
      writePaletteLibrary(actor,next);
      this.#savedPalettes=next;this.#paletteError=false;this.requestUpdate();return true;
    }catch{this.#paletteError=true;this.requestUpdate();return false;}
  }
  #saveGenerated(){
    const generated=this.#generatedPalette,actor=this.#paletteActor;
    if(!actor||!generated)return;
    let index=1;
    while(this.#savedPalettes.some(item=>item.name===t("ui.custom_palette_number",{count:index})))index++;
    const state={kind:"new-palette" as const,actor,generated,name:t("ui.custom_palette_number",{count:index})};
    this.#dialog=state;
    this.requestUpdate();
    void this.updateComplete.then(()=>{
      if(this.#dialog!==state)return;
      const field=this.renderRoot.querySelector<HTMLInputElement>("#new-palette-name");
      field?.focus();field?.select();
    });
  }
  #confirmGenerated(state:{actor:string;generated:Omit<SavedPalette,"id"|"name">;name:string}){
    const name=state.name.trim();
    if(!name||name.length>80||this.#generatedPalette!==state.generated)return;
    if(this.#editPalettes(state.actor,items=>{
      if(items.some(item=>samePalette(item,state.generated)))return items;
      return [...items,{...state.generated,id:nextPaletteId(items),name}];
    })){
      this.#generatedPalette=undefined;
      this.#closeDialog();
    }
  }
  #managePalette(preset:SavedPalette){
    if(!this.#paletteActor)return;
    this.#dialog={kind:"palette",id:preset.id,actor:this.#paletteActor,name:preset.name,original:preset.name};
    this.requestUpdate();
  }
  #demoGauge = 74;
  #demoTileLevel = 65;
  #demoControls:DemoState = {level:65,checked:true,text:""};
  #gaugeFamily:Family="temperature";
  #gaugeExceptionEntity="";
  #gaugeExceptionFamily:Family="generic";
  #variables?: VariableInfo[];
  #variableSearch = "";
  #variableOrigin = "";
  #variableModified = false;
  #variableLimit = 60;
  #newVariable = "";
  #exportName = "Theme Park";
  #exportModules = new Set<ModuleId>(availableModuleIds);
  #importModules = new Set<ModuleId>();
  #importText = "";
  #importPreset?: Preset;
  #replaceImport = false;
  #transferError = "";
  #transferNotice = "";
  #saver?: ScreenSaver;
  #clockPreviewTimer?: number;
  #unsubscribeLanguage?: ()=>void;
  #yamlExpanded = false;
  #dialog?: {kind:"color"; key:string; def:Definition; raw:string; inherited:string; seed?:boolean; calendarId?:string; calendarSwatches?:string[]} |
    {kind:"confirm"; title:string; message:string; action:()=>void} |
    {kind:"demo"} |
    {kind:"palette";id:string;actor:string;name:string;original:string} |
    {kind:"new-palette";actor:string;generated:Omit<SavedPalette,"id"|"name">;name:string};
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
        ${nativeButton(this.#ui,t("ui.cancel"),this.#closeDialog)}
        ${nativeButton(this.#ui,t("ui.confirm"),()=>{this.#closeDialog();state.action();},false,true)}
      `;
    }else if(state?.kind==="demo"){
      title=t("ui.test_dialog");
      content=html`<div class="special-dialog" data-preview="dialog"><p>${t("ui.demo_dialog_description")}</p></div>`;
      actions=html`${nativeButton(this.#ui,t("ui.close"),this.#closeDialog,false,true)}`;
    }else if(state?.kind==="new-palette"){
      title=t("ui.save_palette_title");
      const colors=state.generated[this.#mode||runtime.mode];
      content=html`<div class="special-dialog palette-name-dialog">
        <div class="palette-name-preview" aria-hidden="true">${["palette.primary","palette.accent","palette.background","palette.card"].map(key=>html`<span style=${styleMap({backgroundColor:String(colors[key])})}></span>`)}</div>
        <label for="new-palette-name">${t("ui.palette_name")}</label>
        <input id="new-palette-name" type="text" maxlength="80" autofocus .value=${state.name}
          @input=${(event:Event)=>{state.name=(event.currentTarget as HTMLInputElement).value;this.requestUpdate();}}
          @keydown=${(event:KeyboardEvent)=>{if(event.key==="Enter"&&!event.isComposing){event.preventDefault();this.#confirmGenerated(state);}}}>
        ${this.#paletteError?alert(this.#ui,t("ui.palette_storage_error"),"error"):nothing}
      </div>`;
      actions=html`
        ${nativeButton(this.#ui,t("ui.cancel"),this.#closeDialog)}
        ${nativeButton(this.#ui,t("ui.save_palette"),()=>this.#confirmGenerated(state),!state.name.trim(),true)}
      `;
    }else if(state?.kind==="palette"){
      title=t("ui.manage_palette",{name:state.original});
      content=html`<div class="special-dialog">
        ${nativeInput(this.#ui,{id:"saved-palette-name",label:t("ui.name"),value:state.name,changed:value=>{state.name=value.slice(0,80);this.requestUpdate();}})}
        ${this.#paletteError?alert(this.#ui,t("ui.palette_storage_error"),"error"):nothing}
      </div>`;
      actions=html`
        ${nativeButton(this.#ui,t("ui.delete_palette"),()=>this.#confirm(t("ui.delete_palette"),t("ui.delete_palette_confirm",{name:state.original}),()=>this.#editPalettes(state.actor,items=>items.filter(item=>item.id!==state.id))))}
        ${nativeButton(this.#ui,t("ui.cancel"),this.#closeDialog)}
        ${nativeButton(this.#ui,t("ui.save_palette"),()=>{
          const name=state.name.trim();
          if(name&&this.#editPalettes(state.actor,items=>items.map(item=>item.id===state.id?{...item,name}:item)))this.#closeDialog();
        },!state.name.trim()||state.name.trim()===state.original,true)}
      `;
    }else if(state?.kind==="color"){
      title=state.calendarId ? state.def.label : settingLabel(state.key,state.def.label);
      const resolved=parseHexColor(state.raw)??parseHexColor(displayColor(state.inherited)??"");
      const rgb=resolved?.rgb??[0,0,0] as Rgb;
      const alpha=resolved?.alpha??255;
      const applyColor=(value?:string)=>{
        if(state.calendarId)this.#setCalendarColor(state.calendarId,value);
        else this.#set(state.key,state.def,value);
      };
      const activeStyle=getComputedStyle(this);
      const palette=paletteSwatches(definitions,token=>activeStyle.getPropertyValue("--"+token));
      const selectedColor=resolved?formatHexColor(rgb,255):undefined;
      const change=(raw:string)=>{state.raw=raw;this.requestUpdate();};
      const nativeColor=(event:Event)=>{
        const selected=parseHexColor((event.currentTarget as HTMLInputElement).value);
        if(!selected)return;
        const current=parseHexColor(state.raw)??resolved;
        const next=formatHexColor(selected.rgb,state.seed?255:current?.alpha??255);
        if(next!==state.raw)change(next);
      };
      content=html`<div class="special-dialog color-editor">
        <div class="color-sample">
          <span aria-hidden="true" style=${styleMap({backgroundColor:resolved?formatHexColor(rgb,state.seed?255:alpha):"transparent"})}></span>
          <input id="native-color-picker" type="color" aria-label=${t("ui.open_native_color_picker")} title=${t("ui.open_native_color_picker")}
            .value=${formatHexColor(rgb,255)} @input=${nativeColor} @change=${nativeColor}>
        </div>
        ${state.calendarSwatches?.length?html`<div class="color-palette" role="group" aria-label=${t("section.calendars")}>
          <span class="color-palette-label">${t("section.calendars")}</span>
          <div class="color-palette-swatches">${state.calendarSwatches.map(color=>html`
            <button type="button" class="color-palette-swatch" title=${color} aria-label=${color}
              aria-pressed=${selectedColor===color} @click=${()=>change(formatHexColor(parseHexColor(color)!.rgb,alpha))}>
              <span style=${styleMap({backgroundColor:color})}></span>
            </button>`)}</div>
        </div>`:nothing}
        ${palette.length?html`<div class="color-palette" role="group" aria-label=${t("ui.active_palette")}>
          <span class="color-palette-label">${t("ui.active_palette")}</span>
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
          ${state.calendarId || state.key.split("@")[0]==="charts.color"?nativeButton(this.#ui,t("ui.follow_palette"),()=>{applyColor();this.#closeDialog();}):nothing}
          ${nativeButton(this.#ui,t("ui.cancel"),this.#closeDialog)}
          ${nativeButton(this.#ui,t("ui.apply"),()=>{if(state.raw){if(state.seed){const next=formatHexColor(parseHexColor(state.raw)!.rgb,255);if(next!==this.#seed)this.#generatedPalette=undefined;this.#seed=next;}else applyColor(state.raw);}this.#closeDialog();},!state.raw,true)}
      `;

    }
    return dialog(this.#ui,title,content,!!state,this.#closeDialog,actions);
  }


  constructor() { super(); this.narrow = false; }

  #mobile = mobileLayout();
  #resizePanel = () => {
    const mobile = mobileLayout();
    if (mobile !== this.#mobile || this.#tab === "background" || this.#tab === "global") this.requestUpdate();
    this.#mobile = mobile;
  };

  #stopPreviewScroll?: () => void;
  #previewRef = (preview?: Element) => {
    this.#stopPreviewScroll?.();
    this.#stopPreviewScroll = undefined;
    // Lit calls ref before inserting the section into its scroll container.
    if (preview) queueMicrotask(() => {
      if (preview.isConnected) this.#stopPreviewScroll = watchPreviewScroll(preview);
    });
  };

  // Observe a fixed point in the document flow. The preview's own bounds
  // change when it shrinks, so observing it would feed back into its size.
  #stopPreviewMotion?: () => void;
  #watchPreview = (marker?: Element) => {
    this.#stopPreviewMotion?.();
    this.#stopPreviewMotion = marker ? observePreview(marker) : undefined;
  };

  connectedCallback(): void {
    super.connectedCallback();
    this.#resizePanel();
    this.#unsubscribeLanguage=onLanguageChange(()=>{this.#dialog=undefined;this.#notice="";this.#transferNotice="";this.#transferError="";this.requestUpdate();});
    this.#clockPreviewTimer=window.setInterval(()=>{if(this.#tab==="screensaver"&&!this.#sliderPointer)this.requestUpdate();},15000);
    runtime.addEventListener("change", this.#runtimeChanged);
    runtime.addEventListener("effects", this.#runtimeChanged);
    window.addEventListener("location-changed", this.#routeChanged);
    window.addEventListener("resize",this.#resizePanel);
    window.addEventListener("popstate", this.#routeChanged);
    window.addEventListener("storage",this.#paletteStorageChanged);
    this.addEventListener("pointerdown",this.#beginSlider,true);
    window.addEventListener("pointerup",this.#endSlider,true);
    window.addEventListener("pointercancel",this.#endSlider,true);
    this.#routeChanged();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribeLanguage?.();
    clearInterval(this.#clockPreviewTimer);
    runtime.removeEventListener("change", this.#runtimeChanged);
    runtime.removeEventListener("effects", this.#runtimeChanged);
    window.removeEventListener("location-changed", this.#routeChanged);
    window.removeEventListener("resize",this.#resizePanel);
    window.removeEventListener("popstate", this.#routeChanged);
    window.removeEventListener("storage",this.#paletteStorageChanged);
    this.#saver?.close();
    this.removeEventListener("pointerdown",this.#beginSlider,true);
    window.removeEventListener("pointerup",this.#endSlider,true);
    window.removeEventListener("pointercancel",this.#endSlider,true);
    autosave.flushAll();
  }

  protected willUpdate(): void {
    const lang=(this.hass??runtime.hass)?.language;
    if(lang)setLanguage(lang);
    const id = (this.hass??runtime.hass)?.user?.id;
    if(id!==this.#paletteActor){
      this.#paletteActor=id;this.#generatedPalette=undefined;this.#seed="#6d8e7a";
      this.#loadPalettes();
    }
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
      .map(([id, panel]) => [id, id === "home" ? t("ui.home") : panel.title || (id === "lovelace" ? t("ui.overview") : id)]);
  }

  // Dashboard-only settings remain editable, using the default dashboard
  // as a reference for resolution without a temporary preview session.
  #referenceDashboard(): string | undefined {
    const hass=this.hass??runtime.hass;
    const boards=this.#dashboards();
    const preferred=hass?.userData?.default_panel||hass?.systemData?.default_panel||"home";
    return (boards.find(([id])=>id===preferred)??boards.find(([id])=>id==="lovelace")??boards[0])?.[0];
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
    } catch (error) { this.#transferError = error instanceof SyntaxError ? t("ui.invalid_json") : error instanceof Error ? translateError(error.message) : t("ui.invalid_preset"); }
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
        const raw = resolveDeviceRaw(current,this.#referenceDashboard(),this.#mode || runtime.mode);
        for (const id of importModules) {
          const stateKey = suspensionKey(id);
          const explicit = this.#importPreset.modules[id]?.preferences[stateKey];
          if (explicit || raw[stateKey] !== true || !changes.some(change=>owns(id,change.key)&&change.after)) continue;
          const after = {value:false,apply:"frontend" as const};
          changes = changes.filter(change=>change.key!==stateKey);
          if (current.entries[stateKey]?.value!==false) changes.push({key:stateKey,before:current.entries[stateKey],after});
        }
      } catch (reason) { error = reason instanceof Error ? translateError(reason.message) : t("ui.incompatible_import"); }
    }
    const affected = importModules.filter(id => draft.dirtyFor(key => owns(id, key)));
    const toggle = (set: Set<ModuleId>, id: ModuleId, checked: boolean) => { if (checked) set.add(id); else set.delete(id); this.requestUpdate(); };
    const show = (entry: TransferChange["after"]) => entry ? JSON.stringify(entry.value) : "—";
    const choices = (ids: ModuleId[], set: Set<ModuleId>, prefix:string) => html`<div class="transfer-modules">${ids.map(id=>nativeToggle(this.#ui,{id:prefix+"-"+id,label:text(modules[id].label),value:set.has(id),changed:checked=>toggle(set,id,checked)},true))}</div>`;
    return html`<div class="settings-column native-transfer">
      <p class="description">${t("ui.presets_contain_overrides_saved_on_this_device_without_personal_data_or_the_original_theme")}</p>
      <section class="module-section">${this.#moduleCard(html`<h2>${t("ui.export")}</h2>
        <span>${t("ui.name")}</span>${nativeInput(this.#ui,{id:"export-name",label:t("ui.name"),value:this.#exportName,changed:value=>{this.#exportName=value.slice(0,120);this.requestUpdate();}})}
        ${choices(availableModules(),this.#exportModules,"export-module")}
        <div class="transfer-inline-actions">${nativeButton(this.#ui,t("ui.select_all"),()=>{this.#exportModules=new Set(availableModules());this.requestUpdate();})}
          ${nativeButton(this.#ui,t("ui.none"),()=>{this.#exportModules.clear();this.requestUpdate();})}</div>
        <p>${t("ui.explicit_overrides",{count:Object.keys(selectedEntries).length})}</p>
        ${expansion(this.#ui,t("ui.yaml_compatibility_report"),html`
          <p class="description">${t("ui.only_compatible_explicit_variables_are_exported_the_source_theme_is_not_included_the_result_is_not_guaranteed_to_be_a_standalone_reproduction_check_licenses_before_redistribution")}</p>
          ${([[t("ui.direct_matches"),report.faithful],[t("ui.approximations_and_lost_scopes"),report.approximate],[t("ui.require_mha_not_exported"),report.requiresMha],[t("ui.references_to_check"),report.references]] as const).map(([label,keys])=>html`<h3>${label} (${keys.length})</h3><p class="description">${keys.join(", ")||t("ui.none_aucune")}</p>`)}
        `,this.#yamlExpanded,value=>{this.#yamlExpanded=value;this.requestUpdate();})}
      `,html`
          ${nativeButton(this.#ui,t("ui.export_yaml"),()=>this.#download(report.yaml,"yaml","text/yaml"),!report.faithful.length&&!report.approximate.length)}
          ${nativeButton(this.#ui,t("ui.export_json_preset"),()=>this.#download(JSON.stringify(preset,null,2),"json","application/json"),!Object.keys(selectedEntries).length,true)}
      `)}</section>
      <section class="module-section">${this.#moduleCard(html`<h2>${t("ui.import_an_mha_preset")}</h2>
        <input id="preset-file" type="file" accept=".json,application/json" hidden @change=${async(event:Event)=>{
          const input=event.currentTarget as HTMLInputElement;const file=input.files?.[0];input.value="";
          if(!file)return;
          if(file.size>500_000){this.#transferError=t("ui.file_too_large");this.#importPreset=undefined;this.requestUpdate();return;}
          try{const text=await file.text();if(this.isConnected)this.#loadPreset(text);}
          catch{this.#transferError=t("ui.unable_to_read_the_file");this.#importPreset=undefined;this.requestUpdate();}
        }}>
        <div class="transfer-inline-actions">${nativeButton(this.#ui,t("ui.choose_a_json_file"),()=>this.renderRoot.querySelector<HTMLInputElement>("#preset-file")?.click())}</div>
        ${nativeMultiline(this.#ui,this.hass??runtime.hass,{id:"preset-json",label:t("ui.or_paste_json"),value:this.#importText,changed:value=>{this.#importText=value;this.#importPreset=undefined;this.#transferError="";this.requestUpdate();}})}
        ${this.#importPreset?html`<h3>${this.#importPreset.name}</h3>
          ${this.#importPreset.partialModules?.includes("shapes")?alert(this.#ui,t("ui.legacy_preset_the_card_radius_is_transferred_to_shapes_without_replacing_other_radii"),"info"):nothing}
          ${choices(Object.keys(this.#importPreset.modules) as ModuleId[],this.#importModules,"import-module")}
          ${nativeSelect(this.#ui,{id:"import-mode",label:t("ui.mode"),value:this.#replaceImport?"replace":"merge",choices:[{value:"merge",label:t("ui.merge_overrides")},{value:"replace",label:t("ui.replace_selected_modules_only")}],changed:value=>{this.#replaceImport=value==="replace";this.requestUpdate();}})}
          <p>${t("ui.import_summary",{count:changes.length,affected:changes.filter(change=>change.before!==undefined).length})}</p>
          ${affected.length?alert(this.#ui,t("ui.existing_drafts",{modules:affected.map(id=>text(modules[id].label)).join(", ")}),"warning"):nothing}
          <div class="variable-list">${changes.slice(0,150).map(change=>card(this.#ui,html`<div class="special-row"><strong>${change.key}</strong><small>${show(change.before)} → ${show(change.after)}</small></div>`))}</div>
          ${changes.length>150?html`<small>${t("ui.more_changes",{count:changes.length-150})}</small>`:nothing}

        `:nothing}
        ${error?alert(this.#ui,error,"error"):nothing}
        ${this.#transferNotice?alert(this.#ui,this.#transferNotice,"success"):nothing}
      `,html`
        ${nativeButton(this.#ui,t("ui.validate_preset"),()=>this.#loadPreset(this.#importText))}
        ${this.#importPreset?html`${nativeButton(this.#ui,t("ui.import_settings"),()=>this.#confirm(t("ui.import_settings"),t("ui.selected_settings_will_be_saved_automatically"),()=>{for(const change of changes)draft.edit(change.key,change.after);this.#transferNotice=t("ui.import_started");this.#importPreset=undefined;this.#scheduleSave(draft);this.requestUpdate();}),!!error||!changes.length||!!affected.length||this.#busy,true)}`:nothing}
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
      const board = this.#referenceDashboard();
      const effective = resolveDeviceRaw(profile, board || undefined, this.#mode || runtime.mode);
      if (effective[stateKey] === true)
        draft.edit(stateKey, {value:false,apply:"frontend"});
    }
    draft.edit(key, value === undefined ? undefined : { value, apply });
    // Invalid text is only a transient edit, not a saved preference. Discard
    // errors belonging to controls made inaccessible by this parent change.
    const updated=resolveDeviceRaw(draft.document,this.#referenceDashboard(),this.#mode||runtime.mode);
    for(const error of this.#errors.keys()){
      const owner=moduleOf(error);
      if(owner&&(updated[suspensionKey(owner)]===true||!settingVisible(error.split("@")[0]!,{values:updated})))this.#errors.delete(error);
    }
    if (!this.#conflict) this.#notice = "";
    if(this.#sliderPointer!==undefined)this.#sliderDraft=draft;
    this.#scheduleSave(draft,def.type==="number"||def.type==="length"?(this.#sliderPointer!==undefined?-1:300):def.type==="names"||def.type==="icons"||def.type==="colors"?450:0);
    this.requestUpdate();
  }

  #scheduleSave(draft: Draft, delay=0, after?:()=>Promise<void>) {
    if(draft.dirty||after||autosave.has(draft))autosave.schedule(draft,delay,document=>!this.#hasCssCycles(document),after);
  }

  async #resetDevice(): Promise<void> {
    if(this.#busy)return;
    this.#busy=true;this.requestUpdate();
    try{
      if(!await autosave.settle())throw Error(t("ui.save_pending"));
      await runtime.resetAll();drafts.clear();this.#errors.clear();
      this.#notice=t("ui.preferences_on_this_device_have_been_reset");
    }catch{this.#notice=t("ui.unable_to_reset_try_again");}
    finally{this.#busy=false;this.requestUpdate();}
  }

  #hasCssCycles(document: import("../preferences").PreferenceDocument): boolean {
    const paths = new Set<string | undefined>([undefined, this.#referenceDashboard()]);
    for (const path of paths) for (const mode of ["light", "dark"] as const) {
      const cycles = cssCycles(resolveDevice(document, path, mode));
      if (cycles.length) {
        this.#notice = (t("ui.circular_css_reference")+" ") + cycles.join(", ");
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
      const board=this.#referenceDashboard();
      const values={...clockDefaults,"screensaver.clock":true,...resolveDevice(draft.document,board,mode)};
      if (!this.#saver.open(values, () => undefined, true,mode)) throw Error();
    } catch {
      this.#notice = t("ui.this_window_cannot_display_the_screensaver_preview");
      this.requestUpdate();
    }
  }

  #inherit(key: string, def: Definition, lower: Values, native: Record<string, string>): string {
    const value = lower[key] ?? (key==="animations.duration"?160:key==="animations.sidebarItems"||key==="animations.settingsItems"||key==="animations.newActivity"||key==="title.visible"?true:undefined);
    if (value !== undefined) return formatted(value, def);
    return native[key] ?? "";
  }

  #footer(draft: Draft, section: string) {
    const state=autosave.status(draft);
    const failed=state==="error";
    const pending=state!=="saved"||this.#busy||!!this.#errors.size;
    const conflict=(autosave.error(draft) as {code?:string}|undefined)?.code==="conflict";
    const message=this.#errors.size?t("ui.correct_the_invalid_settings"):failed?
      (conflict?t("ui.local_preferences_changed_in_another_tab"):t("ui.save_failed")):this.#busy||state==="pending"?t("ui.saving"):this.#notice||t("ui.changes_saved");
    return html`<section class="module-footer auto-save" aria-label=${(t("ui.saving_enregistrement")+" ")+section} ?data-pending=${pending}>
      <div class="native-statusbar"><div class="save-status" role="status">${glyph(failed?"mdi:alert-circle-outline":pending?"mdi:cloud-upload-outline":"mdi:check-circle-outline")}<span>${message}</span></div>
        ${failed?html`<div class="actions">${nativeButton(this.#ui,conflict?t("ui.retry_with_the_latest_version"):t("ui.retry"),()=>void autosave.retry(draft))}
          ${nativeButton(this.#ui,t("ui.discard_changes"),()=>this.#confirm(t("ui.discard_changes"),t("ui.unsaved_local_changes_will_be_lost"),()=>autosave.discard(draft)))}</div>`:nothing}
      </div></section>`;
  }

  #resetGroups(draft: Draft, groups: readonly string[], label = t("ui.reset_this_group"), module?: ModuleId, onlyKeys?:readonly string[]) {
    const belongs = module ? (key:string)=>owns(module,key) : matchesTab(this.#tab);
    const matches = (key: string) => belongs(key) && (onlyKeys?onlyKeys.includes(key.split("@")[0]!):groups.includes(setting(key)?.group ?? ""));
    const keys = Object.keys(draft.document.entries).filter(matches);
    if (!keys.length && ![...this.#errors.keys()].some(matches)) return nothing;
    return cardAction(this.#ui,label,()=>this.#confirm(label,t("ui.settings_in_this_section_will_be_reset"),()=>{
      draft.reset(keys);
      if(groups.includes("Palette"))this.#generatedPalette=undefined;
      if (groups.includes("Module status") && configTab(this.#tab)) {
        const key = suspensionKey(module??this.#tab);
        // Reset chart appearance without disabling the module.
        draft.edit(key,{value:(module??this.#tab)!=="charts",apply:"frontend"});
      }
      for (const key of this.#errors.keys()) if (matches(key)) this.#errors.delete(key);
      this.#scheduleSave(draft);
      this.requestUpdate();
    }));
  }

  #moduleCard(content: ReturnType<typeof html>, actions?: import("lit").TemplateResult | typeof nothing) {
    return card(this.#ui,html`<div class="module-card-content">${content}</div>${actions&&actions!==nothing?html`<div class="card-actions mha-card-actions">${actions}</div>`:nothing}`);
  }

  #setCalendarColor(id:string,value?:string) {
    const profile=this.#draft().document;
    const def=definitions[calendarKey]!;
    // Update only the selected entity in each mode, preserving other differences.
    for(const mode of this.#mode ? [this.#mode] : ["light","dark"] as const){
      const key=calendarKey+"@"+mode;
      const next={...(profile.entries[key]?.value as PreferenceMap | undefined)};
      if(value===undefined)delete next[id];
      else next[id]=value;
      this.#set(key,def,Object.keys(next).length ? next : undefined);
    }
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
          <div><h2 id="palette-title">${t("ui.palette")}</h2><p class="description">${t("ui.coordinated_shades_from_backgrounds_to_accents")}</p></div>
          <div class="native-mode-select">${nativeSelect(this.#ui,{id:"palette-mode",label:t("ui.color_mode"),value:this.#mode||"both",choices:[{value:"both",label:t("ui.both")},{value:"light",label:t("ui.light")},{value:"dark",label:t("ui.dark")}],changed:value=>{this.#mode=value==="both"?"":value as Mode;this.requestUpdate();}})}</div>
        </div>
        <h3>${t("section.presets")}</h3>
        <div class="preset-grid">
          ${[...palettes,...this.#savedPalettes].map((preset:Omit<SavedPalette,"id">|SavedPalette) => {
            const custom="id" in preset;
            const name=custom?preset.name:text(preset.name);
            const colors=preset[mode];
            const sample=styleMap({"--tile-surface":String(colors["palette.background"]),"--tile-card":String(colors["palette.card"]),"--tile-ink":String(colors["palette.primary"]),"--tile-accent":String(colors["palette.accent"]),"--tile-text":String(colors["palette.text"])});
            const tile=presetButton(this.#ui,name,html`<span class="palette-tile" style=${sample}><span class="palette-sample" aria-hidden="true"><i></i><i></i><i></i></span><span class="preset-name">${name}</span></span>`,selected(colors),()=>{this.#generatedPalette=undefined;apply(preset.light,preset.dark);this.requestUpdate();},"preset palette-preset");
            return custom?html`<div class="saved-palette" data-saved-palette=${preset.id}>${tile}
              ${this.#ui.available("ha-button")?html`<ha-button class="palette-manage" appearance="plain" variant="neutral" .accessibleLabel=${t("ui.manage_palette",{name})} title=${t("ui.manage_palette",{name})} @click=${()=>this.#managePalette(preset)}>${glyph("mdi:dots-vertical")}</ha-button>`:
                html`<button type="button" class="palette-manage" aria-label=${t("ui.manage_palette",{name})} title=${t("ui.manage_palette",{name})} @click=${()=>this.#managePalette(preset)}>${glyph("mdi:dots-vertical")}</button>`}
            </div>`:tile;
          })}
        </div>
      `)}</section><section class="module-section" aria-label=${t("section.generator")}>${this.#moduleCard(html`
        <div class="palette-generator">
          <h2>${t("section.generator")}</h2>
          <h3>${t("ui.create_from_a_color")}</h3>
          <div class="seed-row">
            <span>${t("ui.seed_color")}</span><button type="button" id="palette-seed" class="visual-color-swatch" aria-label=${t("ui.seed_color")}
            @click=${()=>{this.#dialog={kind:"color",key:"palette-seed",def:{...definitions["palette.primary"]!,label:t("ui.seed_color")},raw:this.#seed,inherited:this.#seed,seed:true};this.requestUpdate();}}>
            <span style=${styleMap({backgroundColor:this.#seed})}></span></button>
            ${nativeButton(this.#ui,t("ui.generate_palette"),()=>{
              const light=generatePalette(this.#seed,"light"),dark=generatePalette(this.#seed,"dark");
              if(light&&dark){this.#generatedPalette={seed:this.#seed,light,dark};apply(light,dark);this.requestUpdate();}
            })}
            ${this.#generatedPalette&&!this.#savedPalettes.some(item=>samePalette(item,this.#generatedPalette!))?nativeButton(this.#ui,t("ui.save_palette"),()=>this.#saveGenerated(),!this.#paletteActor,true):nothing}
          </div>
          ${this.#generatedPalette&&this.#savedPalettes.some(item=>samePalette(item,this.#generatedPalette!))?html`<small role="status">${t("ui.palette_already_saved")}</small>`:nothing}
          ${this.#paletteError?alert(this.#ui,t("ui.palette_storage_error"),"error"):nothing}
        </div>

      `,this.#resetGroups(draft,["Palette"],t("ui.reset_palette")))} </section>`;
  }

  #controlsPreview() {
    return controlsPreview(this.#ui, this.#demoControls, patch => {
      this.#demoControls = {...this.#demoControls, ...patch};
      this.requestUpdate();
    });
  }

  #cardsPreview(values: Values, content?: TemplateResult) {
    return cardsPreview(this.#ui, values, this.#demoTileLevel, level => {
      this.#demoTileLevel = level;
      this.requestUpdate();
    }, content);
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
    return html`<section class="module-section" aria-labelledby="shapes-title">${this.#moduleCard(html`
      <div class="section-title"><div><h2 id="shapes-title">${t("ui.shapes")}</h2><p class="description">${t("ui.corner_rounding_for_cards_and_controls")}</p></div></div>
      <div class="shape-selector">
        ${nativeSlider(this.#ui,{id:"shape-preset",label:(t("ui.shapes_formes")+" ")+(selected<0?t("ui.custom"):text(shapes[level]!.name)),min:0,max:2,step:1,value:level,tooltip:false,changed:apply})}
        <div class="shape-marks" aria-hidden="true">${shapes.map((shape,index)=>html`<span ?data-selected=${selected===index}>${text(shape.name)}</span>`)}</div>
        <div class="shape-preset-status"><span role="status">${selected<0?t("ui.custom"):text(shapes[level]!.name)}</span>
          ${selected<0?nativeButton(this.#ui,t("ui.apply_balanced"),()=>apply(1)):nothing}
        </div>
      </div>

    `,this.#resetGroups(draft,["Shapes"],t("ui.reset_shapes")))}</section>`;
  }

  #advanced(draft: Draft, values: Values, inherited: Values) {
    const entries = draft.document.entries;
    const found = new Map((this.#variables ??= discoverVariables(runtime.tokens)).map(item => [item.name, item]));
    for (const key of [...Object.keys(entries), ...Object.keys(values)]) {
      const name = cssNameForKey(key);
      if (name && !found.has(name)) found.set(name, { name, origin: "Custom", inherited: "", declared: "", mapped: mappedVariables.get(name) ?? [] });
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
        this.#notice = t("ui.linked_variable_changed_in_its_module_save_to_apply");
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
    return html`<section class="module-section" aria-label=${t("ui.css_variables")}>${this.#moduleCard(html`
      <h2>${t("ui.css_variables")}</h2>
      <p class="description">${t("ui.variables_are_detected_on_accessible_open_surfaces_hidden_declarations_inaccessible_stylesheets_and_closed_shadow_dom_cannot_be_fully_inspected")}</p>
      <div class="form-grid">
        ${nativeInput(this.#ui,{id:"variable-search",label:t("ui.search"),placeholder:t("ui.search_for_a_variable"),value:this.#variableSearch,changed:value=>{this.#variableSearch=value;this.#variableLimit=60;this.requestUpdate();}})}
        ${nativeSelect(this.#ui,{id:"variable-origin",label:t("ui.origin"),value:this.#variableOrigin||"__all__",choices:[{value:"__all__",label:t("ui.all")},...[...new Set([...found.values()].map(item=>item.origin))].sort().map(value=>({value,label:value==="Custom"?t("ui.custom_personnalisee"):text(value)}))],changed:value=>{this.#variableOrigin=value==="__all__"?"":value;this.requestUpdate();}})}
        ${nativeSelect(this.#ui,{id:"variable-mode",label:t("ui.variant"),value:this.#mode||"both",choices:[{value:"both",label:t("ui.both")},{value:"light",label:t("ui.light")},{value:"dark",label:t("ui.dark")}],changed:value=>{this.#mode=value==="both"?"":value as Mode;this.requestUpdate();}})}
        ${nativeToggle(this.#ui,{id:"variable-modified",label:t("ui.customized_only"),value:this.#variableModified,changed:value=>{this.#variableModified=value;this.requestUpdate();}},true)}
      </div>
      <div class="special-add">
        ${nativeInput(this.#ui,{id:"new-variable",label:t("ui.new_variable_name"),placeholder:"--ma-variable",value:this.#newVariable,changed:value=>{this.#newVariable=value;this.requestUpdate();}})}
        ${nativeButton(this.#ui,t("ui.add"),()=>{const name=this.#newVariable.trim();this.#variables=[...(this.#variables??[]).filter(item=>item.name!==name),{name,origin:"Custom",declared:"",inherited:"",mapped:mappedVariables.get(name)??[]}];this.#variableSearch=name;this.#variableOrigin="";this.#variableModified=false;this.#newVariable="";this.requestUpdate();},!validCssName(this.#newVariable.trim()))}
        ${nativeButton(this.#ui,t("ui.refresh_detection"),()=>{this.#variables=discoverVariables(runtime.tokens);this.requestUpdate();})}
      </div>
      <small>${rows.length} ${t("ui.variables_alphabetical_order")}</small>
      <div class="variable-list">${rows.slice(0,this.#variableLimit).map(item=>{
        const base=variableKey(item.name),key=base+(this.#mode?"@"+this.#mode:""),mapped=directPreference(item.name);
        const mappedKey=mapped&&mapped+(this.#mode&&setting(mapped)?.modes?"@"+this.#mode:"");
        const advanced=entries[key],typed=mappedKey?entries[mappedKey]:undefined,current=advanced??typed;
        const effective=values[base]??(mapped?values[mapped]:undefined)??item.inherited;
        const lower=inherited[base]??(mapped?inherited[mapped]:undefined)??item.inherited;
        return card(this.#ui,html`<div class="special-row" data-variable=${item.name}>
          <strong>${item.name}</strong><small>${item.origin==="Custom"?t("ui.custom_personnalisee"):text(item.origin)}${item.mapped.length?" · "+item.mapped.map(id=>settingLabel(id,definitions[id]?.label??id)).join(" / "):""}</small>
          ${nativeInput(this.#ui,{id:"css-"+item.name,label:item.name,value:this.#errors.get(key)??String(current?.value??""),placeholder:String(lower??""),invalid:this.#errors.has(key),commitOnChange:true,changed:value=>edit(item.name,value)})}
          <div class="actions"><small>${t("ui.effective_resolved")} ${String(effective||"—")}</small>
            ${typeof effective==="string"&&/^#[0-9a-f]{3,8}$/i.test(effective)?html`<span class="variable-swatch" style=${styleMap({backgroundColor:effective})}></span>`:nothing}
          </div>
          ${this.#errors.has(key)?alert(this.#ui,t("ui.css_value_rejected"),"error"):nothing}
          ${mapped?html`<small>${t("ui.a_typed_value_is_saved_in_its_original_module")}</small>`:item.mapped.length?html`<small>${t("ui.composite_variable_the_advanced_override_may_affect_chart_settings_local_component_styles_may_still_take_precedence")}</small>`:nothing}
        </div>`);
      })}</div>
      ${rows.length>this.#variableLimit?nativeButton(this.#ui,t("ui.show_more"),()=>{this.#variableLimit+=60;this.requestUpdate();}):nothing}
      <p class="description">${t("ui.syntax_validation_does_not_guarantee_compatibility_with_every_component_literal_urls_and_unsupported_constructs_are_rejected")}</p>
    `,this.#resetGroups(draft,["Advanced"],t("ui.reset_css_variables")))}</section>`;
  }

  #gaugeStyleName(id:GaugeStyle):string {
    switch(id){
      case "thermometer":return t("ui.gauge_thermometer");
      case "battery":return t("ui.gauge_battery");
      case "native":return text("Native");case "graduated":return t("ui.gauge_circular");case "linear":return t("ui.gauge_linear");
    }
  }
  #settingsIcons?: { scope:string; rows?:IconTarget[] };

  #iconRows(key:"icons.sidebar"|"icons.settings", hass:Hass, values:Values) {
    let rows:IconTarget[];
    if (key === "icons.sidebar") rows = sidebarTargets(this);
    else {
      const scope = JSON.stringify([hass.user?.id,hass.user?.is_admin,hass.language]);
      if (this.#settingsIcons?.scope !== scope) {
        const cache: {scope:string; rows?:IconTarget[]} = {scope};
        this.#settingsIcons = cache;
        void settingsTargets(this,hass).catch(()=>[]).then(rows=>{
          cache.rows = rows;
          this.requestUpdate();
        });
      }
      if (!this.#settingsIcons.rows) return html`<p>${t("ui.loading")}</p>`;
      rows = this.#settingsIcons.rows;
    }
    if (!rows.length) return nothing;
    const nameKey = key === "icons.sidebar" ? "names.sidebar" : "names.settings";
    const map = (id:string) => (values[id] ?? {}) as Record<string,string>;
    const entry = (id:string,path:string) => Object.hasOwn(map(id),path) ? map(id)[path]! : "";
    const edit = (id:string,path:string,value:string) => {
      const next = {...map(id)};
      if (value.trim()) next[path] = value;
      else delete next[path];
      const def = definitions[id]!;
      if (validValue(def,next)) this.#set(id,def,Object.keys(next).length ? next : undefined);
      else {
        this.#errors.set(id,value);
        this.requestUpdate();
      }
    };
    return html`<div class="icon-rows" data-setting=${key}>${rows.map(({key:path,title})=>html`
      <div class="icon-row" data-path=${path} role="group" aria-label=${title}>
        ${nativeInput(this.#ui,{id:nameKey+"-"+path,label:t("ui.name")+" · "+title,placeholder:title,
          value:entry(nameKey,path),changed:value=>edit(nameKey,path,value)})}
        ${nativeIcon(this.#ui,hass,{id:key+"-"+path,label:t("ui.icon"),value:entry(key,path),
          changed:value=>edit(key,path,value)})}
      </div>`)}
      ${this.#errors.has(key)||this.#errors.has(nameKey)?html`<span role="alert">${t("ui.invalid_value")}</span>`:nothing}
    </div>`;
  }

  #settings(tab: ConfigTab, draft: Draft) {
    const profile = draft.documentFor(matchesTab(tab));
    const board = this.#dashboards();
    const hass = this.hass ?? runtime.hass;
    const preferredBoard = this.#referenceDashboard() || "";
    const mode = this.#mode || runtime.mode;
    const inherited: Values = {};
    const effectiveValues = resolveDevice(profile, preferredBoard || undefined, mode);
    const storedValues = resolveDeviceRaw(profile, preferredBoard || undefined, mode);
    const values = {...effectiveValues,...Object.fromEntries(Object.entries(storedValues).filter(([key])=>ownsPage(tab,key)&&!key.startsWith("module.")))};
    const saverValues:Values=tab==="screensaver"?saverTheme({...clockDefaults,"screensaver.clock":true,...values},mode,runtime.mode):values;
    const stateKey = suspensionKey(tab);
    const moduleSuspended = storedValues[stateKey] === true;
    const reorderSidebar = tab === "sidebar" ? sidebarReorderAction(this) : undefined;
    const moduleTitle = text(modules[tab].label);
    const setSuspension = (value:boolean|undefined) => this.#set(stateKey,definitions[stateKey]!,value,"frontend");
    const observed=runtime.visualInheritance(preferredBoard,mode);
    const defaults=inheritedAppearance(runtime.tokens,values);
    const native={...defaults,...observed};
    // Active chart settings have deterministic defaults, not guesses from
    // whichever chart was most recently mounted. Never persist these values.
    if(storedValues[suspensionKey("charts")]===false){
      for(const [key,value] of Object.entries(chartDefaults(effectiveValues))){
        const def=definitions[key];
        if(def)native[key]=formatted(value,def);
      }
      native["charts.color"]=defaults["charts.color"]??"";
    }
    if(tab==="gauges"&&!moduleSuspended){
      native["gauges.ticks"]="Yes";native["gauges.minMax"]="No";native["gauges.thresholdColors"]="Yes";
      native["gauges.thickness"]=styleFor(this.#gaugeFamily,values)==="native"?"12":"20";
      native["gauges.color"]=defaults["gauges.color"]??"";
    }
    // Observations are presentation only. Never feed them into the preference
    // resolver or save them with the draft.
    const visualDefaults: Values = {};
    for(const [key,raw] of Object.entries(native)){
      const def=definitions[key];
      if(!def||!key.startsWith("charts.")&&!key.startsWith("gauges.")||raw==="Mixed")continue;
      const value=def.type==="boolean"?raw==="Yes"?true:raw==="No"?false:undefined:
        def.type==="number"?parseFloat(raw):def.type==="color"?displayColor(raw):raw;
      if(value!==undefined&&(def.type==="color"&&displayColor(raw)||validValue(def,value)))visualDefaults[key]=value;
    }
    const visualPreviewValues={...visualDefaults,...effectiveValues};
    const visibility={values:saverValues,native,mobile:tab==="header"||tab==="tabs"?this.#mobile:matchMedia("(max-width:600px)").matches};
    const activePage=pageModules(tab).some(id=>storedValues[suspensionKey(id)]!==true);

    const field = (key: string, def: Definition, label?:string) => {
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
        ui:this.#ui, hass, label,
        imageScope,
        setImage:(value,uploaded)=>{
          if(!sameKey(this.#draft().document,profile)||this.#tab!==tab)return;
          this.#set(entryKey,def,value);
          if(uploaded&&value){const kind=key==="screensaver.image"?"screensaver.backgroundMode":key.replace(/\.image$/,".kind");if(definitions[kind])this.#set(kind+(definitions[kind]!.modes&&entryKey.includes("@")?entryKey.slice(entryKey.indexOf("@")):""),definitions[kind]!,"image");}
        },
        openColor:def.type==="color"?()=>{this.#dialog={kind:"color",key:entryKey,def,raw:String(profile.entries[entryKey]?.value??""),inherited:inheritedValue};this.requestUpdate();}:undefined,
        id: entryKey, entry: key==="screensaver.backgroundMode"&&saverValues["screensaver.clock"]===false&&profile.entries[entryKey]?.value==="original"?undefined:profile.entries[entryKey],
        def: key==="screensaver.backgroundMode"&&saverValues["screensaver.clock"]===false?{...def,choices:def.choices?.filter(choice=>choice!=="original")}:def, inherited: inheritedValue, raw: this.#errors.get(entryKey),
        description: descriptions[key]?text(descriptions[key]!):undefined, resettable, dashboards: board,
        set: (value) => this.#set(entryKey, def, value),
        invalid: (raw) => { this.#errors.set(entryKey, raw); this.requestUpdate(); },
      });
      return def.type==="image"?keyed(imageScope,control):control;
    };

    const clockBackdrop=(sample:Values)=>{
        const bg=saverBackground(sample);
        const blur=bg.blur/4,backdrop=bg.backdropBlur/4;
        return html`
          ${bg.translucent?html`<span class="clockface-context" style=${styleMap({filter:"blur("+backdrop+"px)",inset:-Math.ceil(backdrop*3)+"px"})}></span>`:nothing}
          <span class="clockface-backdrop" style=${styleMap({background:bg.background,opacity:String(bg.opacity),filter:"blur("+blur+"px)",inset:-Math.ceil(blur*3)+"px"})}></span>
          <span class="clockface-veil" style=${styleMap({backgroundColor:"rgb(0 0 0 / "+bg.dim+"%)"})}></span>
        `;
    };
    const gallery=()=>html`<div class="clock-gallery" aria-label=${t("ui.clock_face_gallery")}>
      <p class="description">${t("ui.fifteen_designs_live_time_preview_the_palette_and_artistic_background_can_be_customized")}</p>
      <div class="visual-catalog clock-catalog">${clockfaces.map(([id,name])=>{
        const label=text(name);
        const sample:Values={...saverValues,"screensaver.clockStyle":id};
        if(!profile.entries["screensaver.dim"])delete sample["screensaver.dim"];
        return presetButton(this.#ui,label,html`<div class="clockface-sample">
          ${clockBackdrop(sample)}
          ${renderClockface(sample,new Date(),hass)}
        </div><span class="preset-name">${label}</span>`,faceOf(saverValues)===id,()=>this.#set("screensaver.clockStyle",definitions["screensaver.clockStyle"]!,id));
      })}</div>
    </div>`;
    const calendarSection=()=>{
      const items=calendarColors(hass,values);
      if(!items.length)return nothing;
      return html`<div class="settings-subsection" data-section="section.calendars">
        <h3>${t("section.calendars")}</h3>
        <div class="native-settings">${items.map(({id,label,override,inherited})=>{
          const def:Definition={type:"color",label,group:"Palette"};
          const fallback=inherited ?? t("ui.native");
          return html`<div class="section-field">${controlRow({
            ui:this.#ui,hass,id,def,label,dashboards:board,inherited:fallback,
            entry:override ? {value:override,apply:"frontend"} : undefined,
            openColor:()=>{
              this.#dialog={kind:"color",key:id,calendarId:id,calendarSwatches:calendarPalette(values),def,raw:override ?? "",inherited:fallback};
              this.requestUpdate();
            },
            set:value=>this.#setCalendarColor(id,typeof value==="string"?value:undefined),
            invalid:()=>{},
          })}</div>`;
        })}</div>
      </div>`;
    };
    const sectionFields=(spec:SettingsCard)=>visibleSections(spec,visibility).map(part=>part.title==="section.calendars" ? calendarSection() : html`<div class="settings-subsection" data-section=${part.title}>
      <h3>${t(part.title)}</h3><div class="native-settings">${part.rows.map(r=>html`<div class="section-field" ?data-child=${r.child===true}>${field(r.key,definitions[r.key]!,rowLabel(r))}</div>`)}</div></div>`);
    const saverCards=sectionCards.screensaver!;
    const saverSettings=()=>html`
      ${saverCards.map((spec,index)=>index===3&&saverValues["screensaver.clock"]===false?nothing:html`<section class="module-section saver-settings-section" aria-label=${t(spec.title!)}>${this.#moduleCard(html`
        <h2>${t(spec.title!)}</h2>
        ${index===1&&saverValues["screensaver.clock"]!==false?gallery():nothing}
        ${sectionFields(spec)}
      `)}</section>`)}
    `;
    const groupSection = (spec:SettingsCard) => {
      const iconKey = tab==="sidebar" ? "icons.sidebar" : "icons.settings";
      const iconRows = spec.group==="Icons" && hass ? this.#iconRows(iconKey,hass,values) : nothing;
      const name=spec.title?t(spec.title):text(spec.group);
      return html`<section class="module-section" aria-label=${name}>${this.#moduleCard(html`
        ${spec.group===modules[tab].label?nothing:html`<h2>${name}</h2>`}
        ${tab==="global"&&spec.group==="Icons"?html`<p class="description">${t("ui.settings_tiles_description")}</p>`:nothing}
        ${spec.group==="Palette"&&!this.#mode?html`<p class="description">${t("ui.a_color_selected_here_applies_to_both_modes")}</p>`:nothing}
        ${tab==="background"&&spec.group==="Background"?html`<div class="native-mode-select">${nativeSelect(this.#ui,{id:"background-mode",label:t("ui.color_mode"),value:this.#mode||"both",choices:[{value:"both",label:t("ui.both")},{value:"light",label:t("ui.light")},{value:"dark",label:t("ui.dark")}],changed:value=>{this.#mode=value==="both"?"":value as Mode;this.requestUpdate();}})}</div><p class="description">${t("ui.background_mode_description")}</p>`:nothing}
        ${spec.group==="Charts"?html`<p class="description">${t("ui.aggregation_groups_compatible_numeric_samples_into_time_intervals_regardless_of_style_times_indicate_the_center_of_each_interval_native_statistical_bar_charts_and_complex_series_retain_their_original_values")}</p>`:nothing}
        ${tab==="shapes"&&spec.group==="Dialogs"?html`<div class="mha-module-actions">${nativeButton(this.#ui,t("ui.test_dialog"),()=>{this.#dialog={kind:"demo"};this.requestUpdate();})}</div>`:nothing}
        ${iconRows===nothing ? sectionFields(spec) : iconRows}
      `,this.#resetGroups(draft,[spec.group],t("ui.reset_this_group"),undefined,cardKeys(spec)))}</section>`;
    };
    const combined = tab==="header"||tab==="tabs";
    const combinedSection = (id:"header"|"tabs") => {
      const state = suspensionKey(id);
      const suspended = storedValues[state] === true;
      return html`<section class="module-section" aria-label=${text(modules[id].label)}>${this.#moduleCard(html`
        <div class="module-state"><h2>${text(modules[id].label)}</h2>
          <div class="module-state-actions">${nativeToggle(this.#ui,{
            id:id==="header"?"module-suspension":"tabs-module-suspension",
            label:text(modules[id].label),value:!suspended,
            changed:active=>this.#set(state,definitions[state]!,!active,"frontend")
          })}</div>
        </div>
        ${suspended?nothing:sectionCards[id]!.map(spec=>sectionFields(spec))}
      `,suspended?nothing:this.#resetGroups(draft,[...modules[id].groups,"Module status"],id==="header"?t("ui.reset_header"):t("ui.reset_tabs"),id))}</section>`;
    };
    const familyLabel=(f:Family)=>settingLabel(familyKey(f),f);
    const exceptionMap=(values["gauges.exceptions"]&&typeof values["gauges.exceptions"]==="object"&&!Array.isArray(values["gauges.exceptions"])?values["gauges.exceptions"]:{}) as Record<string,string>;
    const setException=(id:string,f?:Family)=>{
      const next={...exceptionMap};if(f)next[id]=f;else delete next[id];
      this.#set("gauges.exceptions",definitions["gauges.exceptions"]!,Object.keys(next).length?next:undefined);
    };
    const baseStyle=String(values["gauges.style"]??"native");
    const automatic=baseStyle==="auto-circular"||baseStyle==="auto-horizontal";
    const selectedFamilyKey=familyKey(this.#gaugeFamily);
    const livePreview=()=>{
      if(moduleSuspended)return nothing;
      switch(tab){
        case "palette":return palettePreview(values);
        case "cards":return this.#cardsPreview(effectiveValues);
        case "shapes":return html`<div class="shape-sample" data-preview="shapes">${this.#cardsPreview(values,this.#controlsPreview())}</div>`;
        case "background":return backgroundPreview(this,effectiveValues,(key,value)=>this.#set(key+(this.#mode?"@"+this.#mode:""),definitions[key]!,value));
        case "charts":return html`<div class="visual-live contextual-demo" data-preview="charts"><small>${t("ui.living_room_temperature_demo")}</small><strong>28 °C</strong>${chartPreview(String(effectiveValues["charts.style"]??"native"),visualPreviewValues,true)}</div>`;
        case "gauges":return html`<div class="visual-live contextual-demo" data-preview="gauges"><small>${familyLabel(this.#gaugeFamily)} · ${this.#gaugeStyleName(styleFor(this.#gaugeFamily,effectiveValues))}</small>${gaugePreview(styleFor(this.#gaugeFamily,effectiveValues),visualPreviewValues,this.#demoGauge,this.#gaugeFamily)}
        <span>${t("ui.gauge_demo")}</span>${nativeSlider(this.#ui,{id:"demo-gauge",label:t("ui.gauge_demo"),min:0,max:100,value:this.#demoGauge,changed:value=>{this.#demoGauge=value;this.requestUpdate();}})}</div>`;
        case "screensaver":{
          const size=Number(saverValues["screensaver.clockSize"]??80);
          const position=saverValues["screensaver.clockPosition"];
          return html`<div class="saver-demo" data-preview="screensaver">
            <div class="saver-scene">
              ${clockBackdrop(saverValues)}
              ${saverValues["screensaver.clock"]===false?nothing:html`<div class="saver-time" style=${styleMap({
                height:size+"%",alignSelf:position==="top"?"start":position==="bottom"?"end":"center",
              })}>${renderClockface(saverValues,new Date(),hass,"editor")}</div>`}
            </div>
            ${cardAction(this.#ui,t("ui.screensaver_preview_apercu_de_la_veille"),()=>void this.#saverPreview(draft))}
          </div>`;
        }
        default:return nothing;
      }
    };
    const preview=livePreview();
    const gaugeGallery=()=>html`<section class="module-section" aria-label=${t("ui.visualization_style")}>${this.#moduleCard(html`
      <h2>${t("ui.visualization_style")}</h2><p class="description">${t("ui.gauge_family_description")}</p>
      ${nativeSelect(this.#ui,{id:"gauge-default",label:t("setting.gauges.style"),value:baseStyle,choices:[
        {value:"native",label:text("Native")},
        {value:"auto-circular",label:t("ui.gauge_auto_circular")},
        {value:"auto-horizontal",label:t("ui.gauge_auto_horizontal")},
        ...(!automatic&&baseStyle!=="native"?[{value:baseStyle,label:this.#gaugeStyleName(baseStyle as GaugeStyle)}]:[])
      ],changed:value=>this.#set("gauges.style",definitions["gauges.style"]!,value==="native"?undefined:value)})}
      ${nativeSelect(this.#ui,{id:"gauge-family",label:t("ui.gauge_family"),value:this.#gaugeFamily,choices:families.map(value=>({value,label:familyLabel(value)})),changed:value=>{this.#gaugeFamily=value as Family;this.requestUpdate();}})}
      <div class="visual-catalog gauge-catalog">${(catalog[this.#gaugeFamily] as readonly GaugeStyle[]).map(id=>presetButton(this.#ui,this.#gaugeStyleName(id),html`${gaugePreview(id,visualPreviewValues,65,this.#gaugeFamily)}<span class="preset-name">${this.#gaugeStyleName(id)}</span>`,styleFor(this.#gaugeFamily,values)===id,()=>this.#set(familyKey(this.#gaugeFamily),definitions[familyKey(this.#gaugeFamily)]!,id)))}</div>
      ${automatic&&values[selectedFamilyKey]!==undefined?nativeButton(this.#ui,t("ui.gauge_use_default"),()=>this.#set(selectedFamilyKey,definitions[selectedFamilyKey]!,undefined)):nothing}
      ${!automatic&&!(catalog[this.#gaugeFamily] as readonly string[]).includes(styleFor(this.#gaugeFamily,values))?html`<small>${t("ui.gauge_legacy")} : ${this.#gaugeStyleName(styleFor(this.#gaugeFamily,values))}</small>`:nothing}
    `)}</section>`;
    const gaugeExceptions=()=>html`<section class="module-section" aria-label=${t("setting.gauges.exceptions")}>${this.#moduleCard(html`
      <h2>${t("setting.gauges.exceptions")}</h2><p class="description">${t("ui.gauge_exceptions_description")}</p>
      <div class="gauge-exceptions">
      ${Object.entries(exceptionMap).map(([id,f])=>html`<div class="gauge-exception-row"><span>${id}</span>${nativeSelect(this.#ui,{id:"gauge-exception-"+id,label:t("ui.gauge_family"),value:f,choices:families.map(value=>({value,label:familyLabel(value)})),changed:value=>setException(id,value as Family)})}${nativeButton(this.#ui,t("ui.gauge_remove_exception"),()=>setException(id))}</div>`)}
      ${nativeSelect(this.#ui,{id:"gauge-exception-entity",label:t("ui.gauge_entity"),value:this.#gaugeExceptionEntity,choices:[{value:"",label:t("ui.gauge_entity")},...Object.values(hass?.states??{}).filter(s=>s.entity_id.startsWith("sensor.")||s.entity_id.startsWith("number.")||s.entity_id.startsWith("input_number.")||s.entity_id.startsWith("counter.")).filter(s=>!Object.hasOwn(exceptionMap,s.entity_id)).sort((a,b)=>a.entity_id.localeCompare(b.entity_id)).map(s=>({value:s.entity_id,label:String(s.attributes.friendly_name??s.entity_id)+" · "+s.entity_id}))],changed:value=>{this.#gaugeExceptionEntity=value;const state=hass?.states[value];this.#gaugeExceptionFamily=classify({entity:value,attributes:state?.attributes});this.requestUpdate();}})}
      ${nativeSelect(this.#ui,{id:"gauge-exception-family",label:t("ui.gauge_family"),value:this.#gaugeExceptionFamily,choices:families.map(value=>({value,label:familyLabel(value)})),changed:value=>{this.#gaugeExceptionFamily=value as Family;this.requestUpdate();}})}
      ${nativeButton(this.#ui,t("ui.gauge_add_exception"),()=>{if(this.#gaugeExceptionEntity){setException(this.#gaugeExceptionEntity,this.#gaugeExceptionFamily);this.#gaugeExceptionEntity="";this.requestUpdate();}},!this.#gaugeExceptionEntity||Object.keys(exceptionMap).length>=50,true)}
      </div>
    `)}</section>`;
    return html`<div class="layout" ?data-module-inactive=${!activePage}>
      ${preview===nothing?nothing:html`<section ${ref(this.#previewRef)} class="sticky-preview" aria-label=${t("ui.preview")}>${preview}</section>
        ${this.#mobile?html`<span class="preview-marker" aria-hidden="true" ${ref(this.#watchPreview)}></span>`:nothing}`}
      <div class="settings-column">
        ${combined?nothing:html`<section class="module-section" aria-label=${t("ui.module_status")}>${this.#moduleCard(html`<div class="module-state">
          <h2>${moduleTitle}</h2>
          <div class="module-state-actions">
            ${nativeToggle(this.#ui,{id:"module-suspension",label:moduleTitle,value:!moduleSuspended,changed:active=>setSuspension(!active)})}
          </div>
        </div>`, reorderSidebar ? cardAction(this.#ui,t("ui.reorder_sidebar"),reorderSidebar) : nothing)}</section>`}
        ${!moduleSuspended&&tab==="palette"?this.#palette(draft,values,mode):nothing}
        ${!moduleSuspended&&tab==="shapes"?this.#shapes(draft,values):nothing}
        ${!moduleSuspended&&tab==="charts"?html`<section class="module-section" aria-label=${t("ui.visualization_style")}>${this.#moduleCard(html`
          <h2>${t("ui.visualization_style")}</h2><p class="description">${t("ui.chart_module_defaults_description")}</p>
          <div class="visual-catalog">${chartStyles.map(([id,label])=>presetButton(this.#ui,text(label),html`${chartPreview(id)}<span class="preset-name">${text(label)}</span>`,(values["charts.style"]??"native")===id,()=>this.#set("charts.style",definitions["charts.style"]!,id)))}</div>
        `)}</section>`:!moduleSuspended&&tab==="gauges"?gaugeGallery():nothing}
        ${combined?["header","tabs"].map(id=>combinedSection(id as "header"|"tabs")):moduleSuspended?nothing:tab==="screensaver"?saverSettings():tab==="advanced"?this.#advanced(draft,values,inherited):(sectionCards[tab]??[]).map(groupSection)}
        ${!moduleSuspended&&tab==="gauges"?gaugeExceptions():nothing}
        ${combined||moduleSuspended?nothing:(()=>{const reset=this.#resetGroups(draft,[...modules[tab].groups,"Module status"],t("ui.reset_this_module"));return reset===nothing?nothing:html`<div class="mha-module-actions">${reset}</div>`;})()}
      </div>
      ${this.#footer(draft, tabName(tab))}
    </div>`;
  }

  #diagnostics() {
    return this.#moduleCard(html`
      <dl class="diag">
        <dt>Home Assistant</dt><dd>${this.hass?.config?.version ?? t("ui.unknown")}</dd>
        <dt>${t("ui.preferences")}</dt><dd>${runtime.loaded ? t("ui.local_this_device") : t("ui.unavailable")}</dd>
        <dt>${t("ui.color_mode")}</dt><dd>${runtime.mode === "dark" ? t("ui.dark") : t("ui.light")}</dd>
        <dt>${t("ui.native_screen_wake_lock")}</dt><dd>${"wakeLock" in navigator ? t("ui.api_available") : t("ui.api_unavailable")}</dd>
        <dt>${t("ui.shadow_dom_elements")}</dt><dd>${"attachShadow" in Element.prototype ? t("ui.supported") : t("ui.unavailable")}</dd>
        ${[...runtime.diagnostics].map(([feature, state]) => html`<dt>${text(feature)}</dt><dd>${text(state)}</dd>`)}
      </dl>
      <h2>${t("ui.component_compatibility")}</h2>
      <dl class="diag">${Object.entries(this.#ui.snapshot()).map(([name,status])=>html`<dt>${name}</dt><dd>${status==="native"?t("ui.native"):status==="loading"?t("ui.loading"):t("ui.fallback")}</dd>`)}</dl>

      <p class="description">${t("ui.to_disable_mha_in_a_tab_from_any_page_add")} <code>?mha_safe=1</code> ${t("ui.to_its_url")}</p>
      <p role="status">${this.#notice}</p>
    `,html`
        ${nativeButton(this.#ui,runtime.safe?t("ui.re_enable_in_this_tab"):t("ui.suspend_in_this_tab"),()=>runtime.setSafe(!runtime.safe))}
        ${nativeButton(this.#ui,runtime.snapshot.enabled?t("ui.suspend_on_this_device"):t("ui.re_enable_on_this_device"),()=>{
          const enabled=!runtime.snapshot.enabled;
          this.#confirm(enabled?t("ui.re_enable_mha"):t("ui.suspend_mha"),t("ui.this_setting_affects_only_this_browser"),async()=>{
            try{await runtime.setGlobal(enabled);this.#notice=t("ui.global_switch_updated");}
            catch{this.#notice=t("ui.unable_to_change_the_global_switch");}
            this.requestUpdate();
          });
        },!runtime.loaded)}
        ${nativeButton(this.#ui,t("ui.reset_this_device"),()=>this.#confirm(t("ui.reset_this_device"),t("ui.all_local_customizations_will_be_cleared_other_devices_will_not_be_changed"),()=>void this.#resetDevice()),!runtime.loaded||this.#busy)}
    `);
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
    const saved = getDocument(runtime.documents, this.#key);
    const states = resolveDeviceRaw(saved, this.#referenceDashboard(), runtime.mode);
    const status = (id: ModuleId) => pageModules(id).some(module => states[suspensionKey(module)] !== true)
      ? t("ui.enabled") : t("ui.disabled");
    return html`<div class="native-library" aria-label=${t("ui.theme_park_sections")}>
      ${groups.map(group => {
        const rows=group.pages.filter(id=>!configTab(id)||availableModules().includes(id)).map(id=>this.#link(id,configTab(id)?status(id):undefined));
        const list=this.#ui.available("ha-list-nav") ? html`<ha-list-nav .ariaLabel=${text(group.label)}>${rows}</ha-list-nav>` : html`<nav class="native-list-fallback" aria-label=${text(group.label)}>${rows}</nav>`;
        return html`<section aria-label=${text(group.label)}><h2 class="category-title">${text(group.label)}</h2>${card(this.#ui,list)}</section>`;
      })}
    </div>`;
  }

  protected render() {
    const tab = this.#tab;
    const draft = this.#draft();
    const title = tab === "home" ? "Theme Park" : tabName(tab);
    const back = this.#ui.available("ha-icon-button") ? html`<ha-icon-button slot="navigationIcon" .label=${t("ui.back_to_theme_park")} @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</ha-icon-button>` :
      html`<button slot="navigationIcon" aria-label=${t("ui.back_to_theme_park")} @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</button>`;
    const content=html`<main aria-label=${t("ui.theme_park_settings")} class=${tab==="home"?"native-home":""}>
        ${configTab(tab) ? html`<p class="page-description">${pageInfo(tab).description}</p>` : nothing}
        ${autosave.failures.filter(f=>f!==draft||tab==="home"||tab==="diagnostic").map(f=>html`<ha-alert alert-type="warning">${t("ui.a_save_is_pending_on_this_device")}
          ${nativeButton(this.#ui,t("ui.retry"),()=>void autosave.retry(f))}
        </ha-alert>`)}
        ${runtime.safe ? alert(this.#ui,t("ui.customizations_suspended_in_this_tab"),"warning") : nothing}
        ${runtime.loaded && !runtime.snapshot.enabled ? alert(this.#ui,t("ui.the_global_switch_suspends_customizations"),"warning") : nothing}
        ${!runtime.loaded && tab !== "diagnostic" ? html`<p role="status">${runtime.failed ? t("ui.preferences_are_unavailable_reload_the_page_to_try_again") : t("ui.loading_local_preferences")}</p>` :
          configTab(tab) ? this.#settings(tab, draft) : tab === "home" ? this.#library() : tab === "transfer" ? this.#transfer(draft) : html`<section class="module-section wide">${this.#diagnostics()}</section>`}
        ${runtime.loaded && tab === "transfer" ? this.#footer(draft, tabName(tab)) : nothing}
      </main>`;
    // Avoid replacing the settings subtree during an edit or mid-scroll.
    const fallback = this.renderRoot.querySelector(".native-fallback-header + main");
    const useNativeBar = this.#ui.available("ha-top-app-bar-fixed") &&
      !(fallback && (fallback.scrollTop > 0 || fallback.matches(":focus-within")));
    return html`<div class="shell" data-mode=${runtime.mode} ?data-narrow=${this.narrow}>
      ${useNativeBar ? html`<ha-top-app-bar-fixed .narrow=${this.narrow}>
        ${tab !== "home" ? back : nothing}<h1 slot="title">${title}</h1>${content}
      </ha-top-app-bar-fixed>` : html`<header class="native-fallback-header">${tab !== "home" ? back : html`<ha-menu-button></ha-menu-button>`}<h1>${title}</h1></header>${content}`}
    ${this.#specialDialog()}</div>`;
  }

}

customElements.define("mha-theme-park-editor", ThemeParkEditor);
