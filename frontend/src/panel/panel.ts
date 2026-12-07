import { html, LitElement, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { Draft } from "../draft";
import { isDashboard, navigate, type Hass } from "../ha";
import { getDocument, replaceDocument, resolve, resolveRaw, sameKey, type DocumentKey, type Owner } from "../preferences";
import { definitions, setting, validValue, type Application, type Definition, type Mode, type Value, type Values } from "../registry";
import { moduleIds, moduleOf, modules, owns, suspensionKey, visualKeys, type ModuleId } from "../modules/registry";
import { exportYaml, makePreset, parsePreset, planImport, type Preset, type TransferChange } from "../modules/transfer";
import { cssNameForKey, validCssName } from "../advanced/validation";
import { cssCycles, directPreference, discoverVariables, mappedVariables, variableKey, type VariableInfo } from "../advanced/catalog";
import { runtime } from "../runtime";
import { inheritedAppearance } from "../adapters/inheritance";
import type { ScreenSaver } from "../wall/saver";
import { generatePalette, palettes } from "./palette";
import { appearancePreview } from "./preview";
import { chartStyles, gaugeStyles, chartPreview, gaugePreview } from "./visual-previews";
import { controlRow, formatted } from "./setting-control";
import { panelStyles } from "./styles";
import { NativeCompatibility } from "./native/compatibility";
import { card, alert } from "./native/surfaces";
import { groups, pageFromPath, pageInfo, pageLink, plainNavigation, type PageId } from "./navigation";

const tabNames = { home: "Studio", portee: "Portée", transfer: "Importer / exporter", diagnostic: "Diagnostics" };

const descriptions: Record<string, string> = {
  "charts.barInterval": "Automatique par défaut : adapte le nombre de barres à la taille du graphique et à sa période. Un intervalle manuel peut produire davantage de barres.",
  "charts.barMethod": "Moyenne des échantillons par défaut. La somme convient uniquement aux quantités additives par intervalle, pas aux températures, puissances instantanées ni compteurs cumulatifs.",
  "charts.barSpacing": "Espace entre les groupes de barres. Valeur par défaut : 30 %. Les données Recorder ne sont jamais modifiées.",
  "frame.enabled": "Détache l’interface Home Assistant du bord de l’écran.",
  "sidebar.floating": "Détache la barre latérale des bords de l’écran. Sur grand écran, l’en-tête suit par défaut le fond de la page.",
  "sidebar.title": "Remplace le titre Home Assistant dans la barre déployée. Jusqu’à 80 caractères sur une ligne.",
  "dialog.blur": "Adoucit l’arrière-plan lorsque Home Assistant ouvre une fenêtre.",
  "dialog.brightness": "Assombrit ou éclaircit l’arrière-plan. À 100 %, le filtre de luminosité est neutre.",
  "dialog.surfaceBlur": "Floute ce qui apparaît à travers la surface de la fenêtre.",
  "dialog.surfaceOpacity": "Réduisez l’opacité pour voir le flou à travers la surface.",
  "native.activity": "Ajoute des surfaces et aère la chronologie d’origine.",
  "native.history": "Présente les graphiques et leurs filtres dans des panneaux distincts.",
  "native.todo": "Arrondit les listes, masque les séparateurs et met en valeur la création d’une liste.",
  "native.settingsIcons": "Utilise une teinte douce de la couleur d’accent du thème.",
  "header.actions": "Rassemble les commandes du dashboard sous un bouton à trois points.",
  "tiles.slider": "OneUI arrondit le curseur de Home Assistant. Material applique le style Material Design 3 aux curseurs à piste simple.",
};

const shapes = [
  { name: "Net", card: "8px", tile: "8px", button: "6px", chip: "6px", badge: "6px", field: "6px" },
  { name: "Doux", card: "20px", tile: "18px", button: "14px", chip: "16px", badge: "16px", field: "12px" },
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
const ownerNames: Record<Owner, string> = { personal: "Mes préférences", shared: "Partagé", device: "Cet appareil" };
type ConfigTab = ModuleId;
const drafts = new Map<string, Draft>();
let lastActor: string | undefined;
let selectedOwner: Owner = "personal";
let selectedDashboard = "";
let selectedApplication: Application = "frontend";


function configTab(tab: Tab): tab is ConfigTab { return Object.hasOwn(modules, tab); }
function tabName(tab: Tab): string { return configTab(tab) ? modules[tab].label : tabNames[tab]; }
function matchesTab(tab: Tab): (key: string) => boolean { return configTab(tab) ? key => owns(tab, key) : () => true; }
const availableModules = () => moduleIds.filter(id => id === "advanced" || visualKeys(id).length > 0);
function keyOf(key: DocumentKey): string { return `${key.owner}:${key.dashboard}`; }

class ThemeParkEditor extends LitElement {
  static properties = { hass: { attribute: false }, narrow: { type: Boolean } };
  static styles = panelStyles;
  declare hass?: Hass;
  declare narrow: boolean;
  #tab: Tab = pageFromPath(location.pathname);
  #ui = new NativeCompatibility(this);
  #owner: Owner = selectedOwner;
  #dashboard = selectedDashboard;
  #scopeApplication: Application = selectedApplication;
  #mode: "" | Mode = "";
  #errors = new Map<string, string>();
  #notice = "";
  #conflict = false;
  #busy = false;
  #seed = "#6d8e7a";
  #previewDashboard = "";
  #demoGauge = 74;
  #variables?: VariableInfo[];
  #variableSearch = "";
  #variableOrigin = "";
  #variableModified = false;
  #variableLimit = 60;
  #newVariable = "";
  #exportName = "MHA Theme Park";
  #exportModules = new Set<ModuleId>(moduleIds);
  #importModules = new Set<ModuleId>();
  #importText = "";
  #importPreset?: Preset;
  #replaceImport = false;
  #transferError = "";
  #transferNotice = "";
  #saver?: ScreenSaver;

  constructor() { super(); this.narrow = false; }

  connectedCallback(): void {
    super.connectedCallback();
    runtime.addEventListener("change", this.#runtimeChanged);
    runtime.addEventListener("effects", this.#runtimeChanged);
    window.addEventListener("location-changed", this.#routeChanged);
    window.addEventListener("popstate", this.#routeChanged);
    this.#routeChanged();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    runtime.removeEventListener("change", this.#runtimeChanged);
    runtime.removeEventListener("effects", this.#runtimeChanged);
    window.removeEventListener("location-changed", this.#routeChanged);
    window.removeEventListener("popstate", this.#routeChanged);
    this.#saver?.close();
  }

  protected willUpdate(): void {
    const id = this.hass?.user?.id;
    if (id && id !== lastActor) {
      if (lastActor !== undefined) {
        drafts.clear();
        this.#owner = selectedOwner = "personal";
        this.#dashboard = selectedDashboard = "";
        this.#scopeApplication = selectedApplication = "frontend";
        this.#tab = pageFromPath(location.pathname);
      }
      lastActor = id;
    }
    if (!this.hass?.user?.is_admin && this.#owner === "shared") this.#owner = selectedOwner = "personal";
  }

  #runtimeChanged = (): void => { this.requestUpdate(); };
  get #key(): DocumentKey {
    return this.#tab === "wall" ? { owner: "device", dashboard: "" } : { owner: this.#owner, dashboard: this.#dashboard };
  }

  #draft(): Draft {
    const key = this.#key;
    const saved = getDocument(runtime.documents, key);
    const draft = drafts.get(keyOf(key));
    if (draft?.dirty) return draft;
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
    if (location.pathname !== pageLink(tab)) navigate(pageLink(tab, location.search));
    else this.#activatePage(tab);
  }

  #activatePage(tab: Tab): void {
    if (this.#tab !== tab) {
      this.#notice = "";
      this.#conflict = false;
      this.#errors.clear();
    }
    this.#tab = tab;
    if (tab === "advanced" && !this.#variables) this.#variables = discoverVariables(runtime.tokens);
    this.requestUpdate();
  }

  #openTransfer(module: ModuleId): void {
    if (module === "wall") this.#selectScope("device");
    this.#exportModules = new Set([module]);
    this.#changeTab("transfer");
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
      } catch (reason) { error = reason instanceof Error ? reason.message : "Import incompatible"; }
    }
    const affected = importModules.filter(id => draft.dirtyFor(key => owns(id, key)));
    const toggle = (set: Set<ModuleId>, id: ModuleId, checked: boolean) => { if (checked) set.add(id); else set.delete(id); this.requestUpdate(); };
    const show = (entry: TransferChange["after"]) => entry ? JSON.stringify(entry.value) + " (" + entry.apply + ")" : "Hérité";
    const choices = (ids: ModuleId[], set: Set<ModuleId>) => html`<div class="transfer-modules">${ids.map(id => html`
      <label><input type="checkbox" .checked=${set.has(id)} @change=${(event: Event) => toggle(set, id, (event.target as HTMLInputElement).checked)}>${modules[id].label}</label>`)}</div>`;
    return html`<div class="settings-column">
      <section class="surface"><h2>Portée source et destination</h2>
        <p class="description">Les presets contiennent uniquement les surcharges enregistrées de la portée sélectionnée, sans données personnelles ni thème d'origine.</p>
        <div class="seed-row"><button class="secondary" @click=${() => this.#changeTab("portee")}>Choisir la portée</button>
          <strong>${ownerNames[saved.owner]} · ${saved.dashboard || "Tous les dashboards"}</strong></div>
      </section>
      <section class="surface"><h2>Exporter</h2>
        <label>Nom<input .value=${this.#exportName} maxlength="120" @input=${(event: Event) => { this.#exportName = (event.target as HTMLInputElement).value; this.requestUpdate(); }}></label>
        ${choices(availableModules(), this.#exportModules)}
        <div class="seed-row"><button class="secondary" @click=${() => { this.#exportModules = new Set(availableModules()); this.requestUpdate(); }}>Tout sélectionner</button>
          <button class="secondary" @click=${() => { this.#exportModules.clear(); this.requestUpdate(); }}>Aucun</button></div>
        <p>${Object.keys(selectedEntries).length} surcharges explicites</p>
        <div class="actions">
          <button class="primary" ?disabled=${!Object.keys(selectedEntries).length} @click=${() => this.#download(JSON.stringify(preset, null, 2), "json", "application/json")}>Exporter le preset JSON</button>
          <button class="secondary" ?disabled=${!report.faithful.length && !report.approximate.length} @click=${() => this.#download(report.yaml, "yaml", "text/yaml")}>Exporter YAML</button>
        </div>
        <details><summary>Rapport de compatibilité YAML</summary>
          <p class="description">Seules les variables explicites compatibles sont exportées. Le thème source n'est pas inclus ; le résultat n'est pas une reproduction autonome garantie. Vérifiez les licences avant redistribution.</p>
          ${([["Correspondances directes", report.faithful], ["Approximations et portées perdues", report.approximate], ["Nécessitent MHA / non exportées", report.requiresMha], ["Références à vérifier", report.references]] as const).map(([label, keys]) => html`<h3>${label} (${keys.length})</h3><p class="description">${keys.join(", ") || "Aucune"}</p>`)}
        </details>
      </section>
      <section class="surface"><h2>Importer un preset MHA</h2>
        <label>Fichier JSON<input type="file" accept=".json,application/json" @change=${async (event: Event) => {
          const file = (event.target as HTMLInputElement).files?.[0];
          if (!file) return;
          if (file.size > 500_000) { this.#transferError = "Fichier trop volumineux"; this.#importPreset = undefined; this.requestUpdate(); return; }
          this.#loadPreset(await file.text());
        }}></label>
        <label>Ou coller le JSON<textarea rows="5" .value=${this.#importText} @input=${(event: Event) => { this.#importText = (event.target as HTMLTextAreaElement).value; this.#importPreset = undefined; this.#transferError = ""; this.requestUpdate(); }}></textarea></label>
        <button class="secondary" @click=${() => this.#loadPreset(this.#importText)}>Valider le preset</button>
        ${this.#importPreset ? html`<h3>${this.#importPreset.name}</h3>
          ${this.#importPreset.partialModules?.includes("shapes") ? html`<p class="description">Ancien preset : le rayon des cartes est transféré vers Mise en forme sans remplacer les autres rayons.</p>` : nothing}
          ${choices(Object.keys(this.#importPreset.modules) as ModuleId[], this.#importModules)}
          <label>Mode<select .value=${this.#replaceImport ? "replace" : "merge"} @change=${(event: Event) => { this.#replaceImport = (event.target as HTMLSelectElement).value === "replace"; this.requestUpdate(); }}>
            <option value="merge">Fusionner les surcharges</option><option value="replace">Remplacer uniquement les modules sélectionnés</option></select></label>
          <p>${changes.length} modification(s) · ${changes.filter(change => change.before !== undefined).length} valeur(s) existante(s) concernée(s)</p>
          ${affected.length ? html`<p class="error">Brouillons existants : ${affected.map(id => modules[id].label).join(", ")}. Enregistrez ou annulez-les dans leurs modules avant d'importer.</p>` : nothing}
          <div class="variable-list">${changes.slice(0, 150).map(change => html`<div class="variable-row"><strong>${change.key}</strong><small>${show(change.before)} → ${show(change.after)}</small></div>`)}</div>
          ${changes.length > 150 ? html`<small>${changes.length - 150} autres modifications.</small>` : nothing}
          <button class="primary" ?disabled=${!!error || !changes.length || !!affected.length || this.#busy} @click=${() => {
            for (const change of changes) draft.edit(change.key, change.after);
            this.#transferNotice = "Import préparé dans les brouillons. Ouvrez chaque module pour prévisualiser puis enregistrer explicitement.";
            this.#importPreset = undefined; this.requestUpdate();
          }}>Préparer les brouillons</button>` : nothing}
        ${error ? html`<p role="alert" class="error">${error}</p>` : nothing}
        ${this.#transferNotice ? html`<p role="status">${this.#transferNotice}</p>` : nothing}
      </section></div>`;
  }

  #set(key: string, def: Definition, value: Value | undefined, application?: Application): void {
    if (this.#busy) return;
    if (configTab(this.#tab) && !owns(this.#tab, key)) return;
    const draft = this.#draft();
    const profile = draft.document;
    this.#errors.delete(key);
    if (profile.dashboard && def.application === "frontend") return;
    const current = profile.entries[key];
    const apply = def.application ?? (def.device || profile.dashboard ? "dashboards" : application ?? (def.interfaceWide || key.startsWith("frame.") ? "frontend" : current?.apply ?? this.#scopeApplication));
    if (def.modes && !key.includes("@") && application === undefined) {
      for (const mode of ["light", "dark"] as const) {
        draft.edit(`${key}@${mode}`, undefined);
        this.#errors.delete(`${key}@${mode}`);
      }
    }
    draft.edit(key, value === undefined ? undefined : { value, apply });
    this.requestUpdate();
  }

  async #save(draft: Draft): Promise<void> {
    if (this.#busy || this.#errors.size) return;
    const matches = matchesTab(this.#tab);
    const document = draft.documentFor(matches);
    if (this.#hasCssCycles(document)) return;
    this.#busy = true;
    this.#notice = "";
    this.#conflict = false;
    this.requestUpdate();
    try {
      await runtime.save(document);
      draft.acknowledge(document, getDocument(runtime.documents, document), matches);
      runtime.setPreview();
      this.#notice = "Préférences enregistrées.";
    } catch (error) {
      this.#conflict = (error as { code?: string })?.code === "conflict";
      this.#notice = this.#conflict ? "Ce profil a changé ailleurs. Actualisez la base du brouillon." :
        "Enregistrement impossible. Vos modifications sont conservées dans le brouillon.";
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  async #rebase(draft: Draft): Promise<void> {
    try {
      draft.rebase(await runtime.conflictRefresh(draft.document));
      this.#conflict = false;
      this.#notice = "Brouillon actualisé. Vérifiez les changements avant d’enregistrer.";
    } catch { this.#notice = "Impossible de récupérer le profil actuel."; }
    this.requestUpdate();
  }

  #cancel(draft: Draft): void {
    draft.discard(matchesTab(this.#tab));
    this.#errors.clear();
    this.#conflict = false;
    this.#notice = "Brouillon annulé.";
    runtime.setPreview();
    this.requestUpdate();
  }

  #resetCurrent(draft: Draft): void {
    if (!confirm("Réinitialiser tous les réglages du profil sélectionné ? Enregistrez ensuite pour appliquer les changements.")) return;
    draft.reset();
    this.#errors.clear();
    this.requestUpdate();
  }

  async #resetOwner(owner: Owner): Promise<void> {
    if (this.#busy || !confirm(`Réinitialiser les préférences de « ${ownerNames[owner]} » ?`)) return;
    this.#busy = true;
    this.#notice = "";
    this.requestUpdate();
    try {
      await runtime.resetAll(owner);
      for (const [key, draft] of drafts) if (draft.document.owner === owner) drafts.delete(key);
      this.#errors.clear();
      runtime.setPreview();
      this.#notice = "Préférences réinitialisées.";
    } catch {
      this.#notice = "Réinitialisation impossible. Actualisez le panneau si le profil a changé.";
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  #selectScope(owner: Owner, dashboard = ""): void {
    this.#owner = selectedOwner = owner;
    this.#dashboard = selectedDashboard = dashboard;
    this.#errors.clear();
    this.#notice = "";
    this.#conflict = false;
    this.requestUpdate();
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
    const docs = replaceDocument(runtime.documents, document);
    const paths = new Set<string | undefined>([undefined, document.dashboard || undefined, ...this.#dashboards().map(([id]) => id)]);
    for (const path of paths) for (const mode of ["light", "dark"] as const) {
      const cycles = cssCycles(resolve(docs, path, mode));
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
      const { ScreenSaver } = await import("../wall/saver");
      if (!this.isConnected) return;
      this.#saver ??= new ScreenSaver();
      const values = Object.fromEntries(Object.entries(draft.document.entries).map(([key, entry]) => [key, entry.value]));
      if (!this.#saver.open(values, () => undefined, true)) throw Error();
    } catch {
      this.#notice = "Cette fenêtre ne peut pas afficher l’aperçu de la veille.";
      this.requestUpdate();
    }
  }

  #scope(draft: Draft) {
    const dash = this.#dashboards();
    return html`
      <p class="description">Un profil personnel s’applique à votre compte. Les réglages partagés s’appliquent à tous les utilisateurs et les réglages de cet appareil restent dans ce navigateur.</p>
      <div class="form-grid">
        <label>Propriétaire <select .value=${this.#owner} @change=${(event: Event) => this.#selectScope((event.target as HTMLSelectElement).value as Owner)}>
          <option value="personal" ?selected=${this.#owner === "personal"}>${ownerNames.personal}</option>
          ${this.hass?.user?.is_admin ? html`<option value="shared" ?selected=${this.#owner === "shared"}>${ownerNames.shared}</option>` : nothing}
          <option value="device" ?selected=${this.#owner === "device"}>${ownerNames.device}</option>
        </select></label>
        <label>Dashboard ciblé <select .value=${this.#dashboard} ?disabled=${this.#owner === "device"}
          @change=${(event: Event) => this.#selectScope(this.#owner, (event.target as HTMLSelectElement).value)}>
          <option value="" ?selected=${!this.#dashboard}>Tous</option>${dash.map(([id, name]) => html`<option value=${id} ?selected=${id === this.#dashboard}>${name}</option>`)}
        </select></label>
        <label>Application par défaut <select .value=${this.#dashboard ? "dashboards" : this.#scopeApplication} ?disabled=${!!this.#dashboard}
          @change=${(event: Event) => { this.#scopeApplication = selectedApplication = (event.target as HTMLSelectElement).value as Application; }}>
          <option value="dashboards" ?selected=${!!this.#dashboard || this.#scopeApplication === "dashboards"}>Dashboards</option><option value="frontend" ?selected=${!this.#dashboard && this.#scopeApplication === "frontend"}>Tout Home Assistant</option>
        </select></label>
      </div>
      <p class="description">Pour changer la portée d’un réglage existant, utilisez l’icône cible à côté de ce réglage.</p>
      <div class="actions">
        <button @click=${() => this.#resetCurrent(draft)}>Tout réinitialiser dans ce profil</button>
        <button ?disabled=${this.#busy} @click=${() => void this.#resetOwner(this.#owner)}>Réinitialiser tous les profils de ce propriétaire</button>
      </div>
    `;
  }

  #inherit(key: string, def: Definition, lower: Values, native: Record<string, string>): string {
    const value = lower[key];
    if (value !== undefined) return formatted(value, def);
    return native[key] ?? "";
  }

  #footer(draft: Draft, section: string) {
    const dirty = draft.dirtyFor(matchesTab(this.#tab));
    return html`<div class="statusbar">
      <div>
        <span role="status">${this.#notice || (dirty ? "Modifications non enregistrées" : "À jour")}</span>
        ${this.#conflict ? html`<button @click=${() => void this.#rebase(draft)}>Actualiser le brouillon</button>` : nothing}
      </div>
      <div class="actions" aria-label=${`Actions · ${section}`}>
        <button ?disabled=${!dirty && !this.#errors.size || this.#busy} @click=${() => this.#cancel(draft)}>Annuler</button>
        ${configTab(this.#tab) ? html`<button class="secondary" @click=${() => this.#openTransfer(this.#tab as ModuleId)}>Importer / exporter</button>` : nothing}
        <button class="primary" ?disabled=${!dirty || this.#busy || !!this.#errors.size || this.#conflict}
          @click=${() => void this.#save(draft)}>${this.#busy ? "Enregistrement…" : "Enregistrer"}</button>
      </div>
    </div>`;
  }

  #resetGroups(draft: Draft, groups: readonly string[], label = "Réinitialiser ce groupe") {
    const belongs = matchesTab(this.#tab);
    const matches = (key: string) => belongs(key) && groups.includes(setting(key)?.group ?? "");
    const keys = Object.keys(draft.document.entries).filter(matches);
    if (!keys.length) return nothing;
    return html`<button class="text-button group-reset" @click=${() => {
      draft.reset(keys);
      for (const key of this.#errors.keys()) if (matches(key)) this.#errors.delete(key);
      this.requestUpdate();
    }}>${label}</button>`;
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
    return html`
      <section class="surface palette-section" aria-labelledby="palette-title">
        <div class="section-title">
          <div><h2 id="palette-title">Palette</h2><p class="description">Des nuances accordées, du fond aux accents.</p></div>
          <div class="segmented" role="group" aria-label="Mode de couleur">
            ${([["", "Les deux"], ["light", "Clair"], ["dark", "Sombre"]] as const).map(([id, label]) =>
              html`<button type="button" aria-pressed=${id === this.#mode} @click=${() => {
                this.#mode = id; this.requestUpdate();
              }}>${label}</button>`)}
          </div>
        </div>
        <div class="preset-grid">
          ${palettes.map((preset) => {
            const colors = preset[mode];
            const sample = styleMap({
              "--tile-surface": String(colors["palette.background"]),
              "--tile-card": String(colors["palette.card"]),
              "--tile-ink": String(colors["palette.primary"]),
              "--tile-accent": String(colors["palette.accent"]),
            });
            return html`<button class="preset palette-preset" type="button" aria-pressed=${selected(colors)}
              @click=${() => apply(preset.light, preset.dark)}>
              <span class="palette-sample" style=${sample} aria-hidden="true">
                <i></i><i></i><i></i>
              </span>
              <span class="preset-name">${preset.name}</span>
            </button>`;
          })}
        </div>
        <details class="subsection">
          <summary>Créer à partir d’une couleur</summary>
          <div class="seed-row">
            <label for="palette-seed">Couleur de départ</label>
            <input id="palette-seed" type="color" .value=${this.#seed}
              @input=${(event: Event) => { this.#seed = (event.target as HTMLInputElement).value; }}>
            <button class="secondary" @click=${() => {
              const light = generatePalette(this.#seed, "light");
              const dark = generatePalette(this.#seed, "dark");
              if (light && dark) apply(light, dark);
            }}>Générer une palette</button>
          </div>
        </details>
        ${this.#resetGroups(draft, ["Palette"], "Réinitialiser la palette")}
      </section>`;
  }

  #shapes(draft: Draft, values: Values) {
    return html`<section class="surface" aria-labelledby="shapes-title">
      <div class="section-title"><div><h2 id="shapes-title">Formes</h2><p class="description">L’arrondi des cartes et des commandes.</p></div></div>
      <div class="preset-grid shape-grid">
        ${shapes.map((shape) => {
          const radii = shapeValues(shape);
          return html`<button class="preset" type="button"
            aria-pressed=${shapeKeys.every((key, index) => !owns("shapes", key) || values[key] === radii[index])}
            @click=${() => shapeKeys.forEach((key, index) => { if (owns("shapes", key)) this.#set(key, definitions[key]!, radii[index]); })}>
            <span class="shape-sample" aria-hidden="true" style=${styleMap({ "--demo-card": shape.card, "--demo-button": shape.button })}>
              <span><i></i><b></b></span>
            </span>
            <span class="preset-name">${shape.name}</span>
          </button>`;
        })}
      </div>
      ${this.#resetGroups(draft, ["Formes"], "Réinitialiser les formes")}
    </section>`;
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
    return html`<section class="surface" aria-label="Variables CSS">
      <h2>Variables CSS</h2>
      <p class="description">Les variables sont détectées sur les surfaces ouvertes accessibles. Les déclarations masquées, feuilles inaccessibles et Shadow DOM fermés ne sont pas exhaustivement inspectables.</p>
      <div class="form-grid">
        <label>Rechercher<input type="search" .value=${this.#variableSearch} @input=${(event: Event) => { this.#variableSearch = (event.target as HTMLInputElement).value; this.#variableLimit = 60; this.requestUpdate(); }}></label>
        <label>Origine<select .value=${this.#variableOrigin} @change=${(event: Event) => { this.#variableOrigin = (event.target as HTMLSelectElement).value; this.requestUpdate(); }}>
          <option value="">Toutes</option>${[...new Set([...found.values()].map(item => item.origin))].sort().map(origin => html`<option value=${origin} ?selected=${origin === this.#variableOrigin}>${origin}</option>`)}
        </select></label>
        <label>Variante<select .value=${this.#mode} @change=${(event: Event) => { this.#mode = (event.target as HTMLSelectElement).value as "" | Mode; this.requestUpdate(); }}>
          <option value="" ?selected=${!this.#mode}>Les deux</option><option value="light" ?selected=${this.#mode === "light"}>Clair</option><option value="dark" ?selected=${this.#mode === "dark"}>Sombre</option></select></label>
        <label><input type="checkbox" .checked=${this.#variableModified} @change=${(event: Event) => { this.#variableModified = (event.target as HTMLInputElement).checked; this.requestUpdate(); }}> Personnalisées seulement</label>
      </div>
      <div class="seed-row"><input aria-label="Nom de la nouvelle variable" placeholder="--ma-variable" .value=${this.#newVariable} @input=${(event: Event) => { this.#newVariable = (event.target as HTMLInputElement).value; this.requestUpdate(); }}>
        <button class="secondary" ?disabled=${!validCssName(this.#newVariable.trim())} @click=${() => {
          const name = this.#newVariable.trim();
          this.#variables = [...(this.#variables ?? []).filter(item => item.name !== name), { name, origin: "Personnalisée", declared: "", inherited: "", mapped: mappedVariables.get(name) ?? [] }];
          this.#variableSearch = name; this.#variableOrigin = ""; this.#variableModified = false; this.#newVariable = ""; this.requestUpdate();
        }}>Ajouter</button>
        <button class="text-button" @click=${() => { this.#variables = discoverVariables(runtime.tokens); this.requestUpdate(); }}>Actualiser la détection</button>
      </div>
      <small>${rows.length} variables · tri alphabétique</small>
      <div class="variable-list">${rows.slice(0, this.#variableLimit).map(item => {
        const base = variableKey(item.name);
        const key = base + (this.#mode ? "@" + this.#mode : "");
        const mapped = directPreference(item.name);
        const mappedKey = mapped && mapped + (this.#mode && setting(mapped)?.modes ? "@" + this.#mode : "");
        const advanced = entries[key];
        const typed = mappedKey ? entries[mappedKey] : undefined;
        const current = advanced ?? typed;
        const effective = values[base] ?? (mapped ? values[mapped] : undefined) ?? item.inherited;
        const lower = inherited[base] ?? (mapped ? inherited[mapped] : undefined) ?? item.inherited;
        return html`<div class="variable-row">
          <div><strong>${item.name}</strong><small>${item.origin}${item.mapped.length ? " · " + item.mapped.map(id => definitions[id]?.label ?? id).join(" / ") : ""}</small></div>
          <small>Déclarée : ${item.declared || "Non accessible"} · Héritée : ${String(lower || "—")}</small>
          <label>Personnalisation <input aria-label=${item.name} .value=${this.#errors.get(key) ?? String(current?.value ?? "")} placeholder=${String(lower ?? "")}
            @change=${(event: Event) => edit(item.name, (event.target as HTMLInputElement).value)}></label>
          <div class="seed-row"><small>Effective (résolution) : ${String(effective || "—")}</small>
            ${typeof effective === "string" && /^#[0-9a-f]{3,8}$/i.test(effective) ? html`<span class="variable-swatch" style=${styleMap({ backgroundColor: effective })}></span>` : nothing}
            ${current ? html`<button class="text-button" @click=${() => {
              if (advanced) this.#set(key, setting(key)!, undefined);
              else edit(item.name, "");
            }}>Réinitialiser</button>` : nothing}
          </div>
          ${this.#errors.has(key) ? html`<small class="error">Valeur CSS refusée.</small>` : nothing}
          ${mapped ? html`<small>Une valeur typée est enregistrée dans son module d'origine.</small>` : item.mapped.length ? html`<small>Variable composite : la surcharge avancée peut influencer les réglages graphiques; les styles locaux du composant peuvent rester prioritaires.</small>` : nothing}
        </div>`;
      })}</div>
      ${rows.length > this.#variableLimit ? html`<button class="secondary" @click=${() => { this.#variableLimit += 60; this.requestUpdate(); }}>Afficher davantage</button>` : nothing}
      <p class="description">La validation syntaxique ne garantit pas la compatibilité avec chaque composant. Les URL littérales et les constructions non autorisées sont refusées.</p>
    </section>`;
  }

  #settings(tab: ConfigTab, draft: Draft) {
    const profile = draft.documentFor(matchesTab(tab));
    const board = this.#dashboards();
    const sensors = Object.values(this.hass?.states ?? {}).filter((state) => state.entity_id.startsWith("binary_sensor."))
      .map((state): [string, string] => [state.entity_id, String(state.attributes.friendly_name ?? state.entity_id)]);
    const hass = this.hass ?? runtime.hass;
    const defaultBoard = hass?.userData?.default_panel || hass?.systemData?.default_panel || "home";
    const preferredBoard = profile.dashboard || this.#previewDashboard ||
      (board.find(([id]) => id === defaultBoard) ?? board.find(([id]) => id === "lovelace") ?? board[0])?.[0] || "";
    const mode = this.#mode || runtime.mode;
    const docs = runtime.documents;
    const inherited = resolve(docs.filter((doc) => !sameKey(doc, profile)), preferredBoard || undefined, mode);
    const previewDocs = replaceDocument(docs, profile);
    const values = resolve(previewDocs, preferredBoard || undefined, mode);
    const moduleSuspended = resolveRaw(previewDocs, preferredBoard || undefined, mode)[suspensionKey(tab)] === true;
    const suspension = profile.entries[suspensionKey(tab)]?.value;
    const native = inheritedAppearance(runtime.tokens, values);
    const floatingSidebar = values["sidebar.floating"] === true;
    const floatingSidebarFields = ["sidebar.radius", "sidebar.floatingBorderWidth", "sidebar.floatingBorder", "sidebar.floatingShadow"];

    const field = (key: string, def: Definition) => {
      const entryKey = this.#mode && def.modes ? `${key}@${this.#mode}` : key;
      const general = profile.entries[key];
      const resettable = !!def.modes && !this.#mode && (!!profile.entries[`${key}@light`] || !!profile.entries[`${key}@dark`]);
      const inheritedValue = def.modes && general && this.#mode ? formatted(general.value, def) :
        resettable ? formatted(values[key], def) : this.#inherit(key, def, inherited, native);
      return controlRow({
        id: entryKey, entry: profile.entries[entryKey], def, inherited: inheritedValue, raw: this.#errors.get(entryKey),
        description: descriptions[key], resettable, dashboard: !!profile.dashboard, dashboards: board, sensors,
        set: (value, application) => this.#set(entryKey, def, value, application),
        invalid: (raw) => { this.#errors.set(entryKey, raw); this.requestUpdate(); },
      });
    };

    const fields = (group: string, exclude?: string) => Object.entries(definitions)
      .filter(([key, def]) => owns(tab, key) && def.group === group && key !== exclude &&
        !["charts.style", "gauges.style"].includes(key) &&
        (!key.startsWith("charts.bar") || ["vertical-bars","horizontal-bars"].includes(String(values["charts.style"])) || this.#errors.has(key)) &&
        (floatingSidebar || !floatingSidebarFields.includes(key) || this.#errors.has(key)) &&
        (!floatingSidebar || key !== "sidebar.shadow"))
      .map(([key, def]) => field(key, def));
    const groupSection = (group: string, name = group) => html`<section class="surface" aria-label=${name}>
      <h2>${name}</h2>
      ${group === "Palette" && !this.#mode ? html`<p class="description">Une couleur choisie ici s’applique aux deux modes.</p>` : nothing}
      ${group === "Graphiques" && ["vertical-bars","horizontal-bars"].includes(String(values["charts.style"])) ? html`<p class="description">Les barres agrègent les échantillons numériques compatibles dans des intervalles de temps. Les heures indiquent le centre de l’intervalle. Les graphiques statistiques à barres natifs ou séries complexes conservent leurs valeurs d’origine.</p>` : nothing}
      ${fields(group)}
      ${this.#resetGroups(draft, [group])}
    </section>`;
    const shortcuts = (path: string, name: string) => html`<button class="secondary" ?disabled=${!this.#canPreview(path)}
      @click=${() => this.#startPreview(draft, path)}>${name}${glyph("mdi:arrow-top-right")}</button>`;
    return html`<div class="layout">
      <div class="settings-column">
        <section class="surface module-state" aria-label="État du module">
          <div><h2>${moduleSuspended ? "Suspendu" : "Personnalisation active"}</h2>
          <p class="description">La suspension conserve vos réglages et retire leurs effets.</p></div>
          <label>Dans ce profil <select .value=${suspension === undefined ? "inherit" : suspension ? "paused" : "active"} @change=${(event: Event) => {
            const value = (event.target as HTMLSelectElement).value;
            const key = suspensionKey(tab);
            this.#set(key, definitions[key]!, value === "inherit" ? undefined : value === "paused", profile.dashboard ? "dashboards" : "frontend");
          }}>
            <option value="inherit" ?selected=${suspension === undefined}>Hériter</option>
            <option value="active" ?selected=${suspension === false}>Actif</option>
            <option value="paused" ?selected=${suspension === true}>Suspendu</option>
          </select></label>
        </section>
        ${tab === "palette" ? this.#palette(draft, values, mode) : nothing}
        ${tab === "shapes" ? this.#shapes(draft, values) : nothing}
        ${tab === "charts" || tab === "gauges" ? html`<section class="surface"><h2>Style de représentation</h2>
          <p class="description">Sans surcharge, les composants Home Assistant conservent leur rendu. Les miniatures utilisent des données de démonstration.</p>
          <div class="visual-catalog">${(tab === "charts" ? chartStyles : gaugeStyles).map(([id,label]) => html`<button class="preset" aria-pressed=${values[tab+".style"] === id} @click=${() => this.#set(tab+".style", definitions[tab+".style"]!, id)}>
            ${tab === "charts" ? chartPreview(id) : gaugePreview(id)}<span class="preset-name">${label}</span>
          </button>`)}</div>
          <button class="text-button" @click=${() => this.#set(tab+".style", definitions[tab+".style"]!, undefined)}>Hériter du style</button>
        </section>` : nothing}
        ${tab === "advanced" ? this.#advanced(draft, values, inherited) : modules[tab].groups.map(group => groupSection(group, group === "Palette" ? "Couleurs individuelles" : group === "Formes" ? "Rayons individuels" : group))}
        ${this.#resetGroups(draft, [...modules[tab].groups, "État du module"], "Réinitialiser ce module")}
      </div>
      <aside class="surface preview" aria-label="Aperçu des réglages">
        <div class="section-title">
          <h2>${tab === "wall" ? "Essayer le mode mural" : "Aperçu"}</h2>
          ${tab !== "wall" ? html`<small>Exemple · ${mode === "dark" ? "Sombre" : "Clair"}</small>` : nothing}
        </div>
        ${tab === "charts" ? html`<div class="visual-live"><small>Température du séjour · démonstration</small><strong>28 °C</strong>${chartPreview(String(values["charts.style"] ?? "native"), values, true)}</div>` :
          tab === "gauges" ? html`<div class="visual-live"><small>Humidité du séjour · démonstration</small>${gaugePreview(String(values["gauges.style"] ?? "native"), values,this.#demoGauge)}
            <label>Valeur de démonstration · ${this.#demoGauge}%<input type="range" min="0" max="100" .value=${String(this.#demoGauge)} @input=${(event: Event)=>{this.#demoGauge=Number((event.target as HTMLInputElement).value);this.requestUpdate();}}></label></div>` :
          tab !== "wall" ? appearancePreview(values, mode, runtime.mode) : nothing}
        <div class="try">
          <label for="preview-dashboard">Dashboard d’essai</label>
          <select id="preview-dashboard" .value=${preferredBoard} ?disabled=${!!profile.dashboard}
            @change=${(event: Event) => { this.#previewDashboard = (event.target as HTMLSelectElement).value; this.requestUpdate(); }}>
            ${board.map(([id, name]) => html`<option value=${id} ?selected=${id === preferredBoard}>${name}</option>`)}
          </select>
          ${shortcuts(preferredBoard, "Essayer sur le dashboard")}
          ${tab !== "wall" && !profile.dashboard ? html`<div class="native-links">
            ${nativePages.filter(([id]) => (this.hass ?? runtime.hass)?.panels?.[id])
              .map(([id, name]) => shortcuts(id, `Essayer dans ${name}`))}
          </div>` : nothing}
          ${tab === "wall" ? html`<button class="secondary" @click=${() => void this.#saverPreview(draft)}>Aperçu de la veille</button>
            <button class="text-button" @click=${async () => {
              const { clearWallPause } = await import("../wall/controller");
              clearWallPause();
              this.#notice = "Le mode mural reprendra sur les dashboards sélectionnés.";
              this.requestUpdate();
            }}>Reprendre le mode mural</button>` : nothing}
        </div>
      </aside>
    </div>`;
  }

  #diagnostics() {
    return html`
      <dl class="diag">
        <dt>Home Assistant</dt><dd>${this.hass?.config?.version ?? "Inconnu"}</dd>
        <dt>Préférences</dt><dd>${runtime.loaded ? "Connectées" : "Indisponibles"}</dd>
        <dt>Mode de couleur</dt><dd>${runtime.mode === "dark" ? "Sombre" : "Clair"}</dd>
        <dt>Veille native de l’écran</dt><dd>${"wakeLock" in navigator ? "API disponible" : "API indisponible"}</dd>
        <dt>Éléments en Shadow DOM</dt><dd>${"attachShadow" in Element.prototype ? "Pris en charge" : "Indisponibles"}</dd>
        ${[...runtime.diagnostics].map(([feature, state]) => html`<dt>${feature}</dt><dd>${state}</dd>`)}
      </dl>
      <div class="actions">
        <button @click=${() => runtime.setSafe(!runtime.safe)}>${runtime.safe ? "Réactiver dans cet onglet" : "Suspendre dans cet onglet"}</button>
        ${this.hass?.user?.is_admin ? html`<button ?disabled=${!runtime.loaded} @click=${async () => {
          try { await runtime.setGlobal(!runtime.snapshot.enabled); this.#notice = "Interrupteur général mis à jour."; }
          catch { this.#notice = "Impossible de modifier l’interrupteur général."; }
          this.requestUpdate();
        }}>${runtime.snapshot.enabled ? "Suspendre pour tous" : "Réactiver pour tous"}</button>` : nothing}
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
      <ha-icon slot="start" .icon=${info.icon} aria-hidden="true"></ha-icon>
      <ha-icon slot="end" .icon=${"mdi:chevron-right"} aria-hidden="true"></ha-icon>
    </ha-list-item-button>` : html`<a class="module-link" data-mha-page=${tab} href=${href} @click=${click}>
      ${glyph(info.icon)}<span><strong>${info.label}</strong><small>${description}</small></span>${glyph("mdi:chevron-right")}
    </a>`;
  }

  #library() {
    const status = (id: ModuleId) => {
      const key = id === "wall" ? { owner: "device" as const, dashboard: "" } : this.#key;
      const saved = getDocument(runtime.documents, key);
      const count = Object.keys(saved.entries).filter(entry => owns(id, entry) && entry !== suspensionKey(id)).length;
      const suspended = resolveRaw(runtime.documents, key.dashboard || this.#previewDashboard || undefined, runtime.mode)[suspensionKey(id)] === true;
      const dirty = drafts.get(keyOf(key))?.dirtyFor(entry => owns(id, entry));
      return dirty ? "Brouillon" : suspended ? "Suspendu" : count ? `${count} réglage(s) personnalisé(s)` : "Hérité";
    };
    return html`<div class="native-library" aria-label="Sections de MHA Theme Park">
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
    const ownerLabel = ownerNames[this.#key.owner];
    const target = this.#key.dashboard;
    const scopeLabel = target ? this.#dashboards().find(([id]) => id === target)?.[1] ?? target : ownerLabel;
    const title = tab === "home" ? "MHA Theme Park" : tabName(tab);
    const back = this.#ui.available("ha-icon-button") ? html`<ha-icon-button slot="navigationIcon" .label=${"Retour à MHA Theme Park"} @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</ha-icon-button>` :
      html`<button slot="navigationIcon" aria-label="Retour à MHA Theme Park" @click=${()=>this.#changeTab("home")}>${glyph("mdi:arrow-left")}</button>`;
    const scope = this.#ui.available("ha-button") ? html`<ha-button slot="actionItems" class="native-scope-button" appearance="plain" variant="neutral"
      .accessibleLabel=${`Portée actuelle · ${scopeLabel}`} @click=${()=>this.#changeTab("portee")}>
      <ha-icon slot="start" .icon=${"mdi:account-circle-outline"}></ha-icon><span>${scopeLabel}</span><ha-icon slot="end" .icon=${"mdi:chevron-down"}></ha-icon>
    </ha-button>` : html`<button slot="actionItems" class="scope-button secondary" aria-label=${`Portée actuelle · ${scopeLabel}`} @click=${()=>this.#changeTab("portee")}>${glyph("mdi:account-circle-outline")}<span>${scopeLabel}</span></button>`;
    const content=html`<main aria-label="Réglages de MHA Theme Park" class=${tab==="home"?"native-home":""}>
        ${configTab(tab) ? html`<p class="page-description">${modules[tab].description}</p>` : nothing}
        ${runtime.safe ? alert(this.#ui,"Personnalisations suspendues dans cet onglet.","warning") : nothing}
        ${runtime.loaded && !runtime.snapshot.enabled ? alert(this.#ui,"L’interrupteur général suspend les personnalisations.","warning") : nothing}
        ${!runtime.loaded && tab !== "diagnostic" ? html`<p role="status">${runtime.failed ? "Les préférences sont indisponibles. Rechargez la page pour réessayer." : "Connexion aux préférences…"}</p>` :
          configTab(tab) ? this.#settings(tab, draft) : tab === "home" ? this.#library() : tab === "transfer" ? this.#transfer(draft) : html`<section class="surface wide">${tab === "portee" ? this.#scope(draft) : this.#diagnostics()}</section>`}
        ${runtime.loaded && tab !== "diagnostic" && tab !== "home" && tab !== "transfer" ? this.#footer(draft, tabName(tab)) : nothing}
      </main>`;
    return html`<div class="shell" data-mode=${runtime.mode} ?data-narrow=${this.narrow}>
      ${this.#ui.available("ha-top-app-bar-fixed") ? html`<ha-top-app-bar-fixed .narrow=${this.narrow}>
        ${tab !== "home" ? back : nothing}<h1 slot="title">${title}</h1>${scope}${content}
      </ha-top-app-bar-fixed>` : html`<header class="native-fallback-header">${tab !== "home" ? back : html`<ha-menu-button></ha-menu-button>`}<h1>${title}</h1>${scope}</header>${content}`}
    </div>`;
  }

}

customElements.define("mha-theme-park-editor", ThemeParkEditor);
