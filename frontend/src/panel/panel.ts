import { html, LitElement, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { Draft } from "../draft";
import { navigate, type Hass } from "../ha";
import { getDocument, replaceDocument, resolve, sameKey, type DocumentKey, type Owner } from "../preferences";
import { definitions, sections, type Application, type Definition, type Mode, type Value, type Values } from "../registry";
import { runtime } from "../runtime";
import type { ScreenSaver } from "../wall/saver";
import { generatePalette } from "./palette";
import { appearancePreview, gaugePreview } from "./preview";
import { controlRow, formatted } from "./setting-control";
import { panelStyles } from "./styles";

const tabNames = {
  apparence: "Apparence", graphiques: "Graphiques", portee: "Portée", mur: "Mur",
  activite: "Activité", historique: "Historique", diagnostic: "Diagnostics",
};

type Tab = keyof typeof tabNames;
const ownerNames: Record<Owner, string> = { personal: "Mes préférences", shared: "Partagé", device: "Cet appareil" };
const configTabs = ["apparence", "graphiques", "mur"] as const;
type ConfigTab = typeof configTabs[number];
const drafts = new Map<string, Draft>();
let lastActor: string | undefined;
let selectedTab: Tab = "apparence";
let selectedOwner: Owner = "personal";
let selectedDashboard = "";
let verifiedBandData = false;

function configTab(tab: Tab): tab is ConfigTab { return (configTabs as readonly string[]).includes(tab); }
function keyOf(key: DocumentKey): string { return `${key.owner}:${key.dashboard}`; }

class ThemeParkEditor extends LitElement {
  static properties = { hass: { attribute: false }, narrow: { type: Boolean } };
  static styles = panelStyles;
  declare hass?: Hass;
  declare narrow: boolean;
  #tab: Tab = selectedTab;
  #owner: Owner = selectedOwner;
  #dashboard = selectedDashboard;
  #scopeApplication: Application = "dashboards";
  #groups: Partial<Record<ConfigTab, string>> = {};
  #mode: "" | Mode = "";
  #errors = new Map<string, string>();
  #notice = "";
  #conflict = false;
  #busy = false;
  #seed = "#087f8c";
  #previewDashboard = "";
  #saver?: ScreenSaver;
  #viewStatus: Partial<Record<"activite" | "historique", "loading" | "ready" | "error">> = {};

  constructor() { super(); this.narrow = false; }

  connectedCallback(): void {
    super.connectedCallback();
    runtime.addEventListener("change", this.#runtimeChanged);
    runtime.addEventListener("effects", this.#runtimeChanged);
    this.#prepareView(this.#tab);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    runtime.removeEventListener("change", this.#runtimeChanged);
    runtime.removeEventListener("effects", this.#runtimeChanged);
    this.#saver?.close();
  }

  protected willUpdate(): void {
    const id = this.hass?.user?.id;
    if (id && id !== lastActor) {
      if (lastActor !== undefined) {
        drafts.clear();
        verifiedBandData = false;
        this.#owner = selectedOwner = "personal";
        this.#dashboard = selectedDashboard = "";
        this.#tab = selectedTab = "apparence";
      }
      lastActor = id;
    }
    if (!this.hass?.user?.is_admin && this.#owner === "shared") this.#owner = selectedOwner = "personal";
  }

  #runtimeChanged = (): void => { this.requestUpdate(); };
  get #key(): DocumentKey {
    return this.#tab === "mur" ? { owner: "device", dashboard: "" } : { owner: this.#owner, dashboard: this.#dashboard };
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
    return Object.entries((this.hass ?? runtime.hass)?.panels ?? {}).filter(([, panel]) => panel.component_name === "lovelace")
      .map(([id, panel]) => [id, panel.title || (id === "lovelace" ? "Aperçu" : id)]);
  }

  #changeTab(tab: Tab): void {
    if (this.#tab !== tab) {
      this.#notice = "";
      this.#conflict = false;
      this.#errors.clear();
    }
    this.#tab = selectedTab = tab;
    this.#prepareView(tab);
    this.requestUpdate();
  }

  #prepareView(tab: Tab): void {
    if (tab !== "activite" && tab !== "historique" || this.#viewStatus[tab] === "loading" || this.#viewStatus[tab] === "ready") return;
    this.#viewStatus[tab] = "loading";
    const task = tab === "activite" ? import("./activity") : import("./history");
    void task.then(() => { this.#viewStatus[tab] = "ready"; })
      .catch(() => { this.#viewStatus[tab] = "error"; }).finally(() => this.requestUpdate());
  }

  #set(key: string, def: Definition, value: Value | undefined, application?: Application): void {
    const draft = this.#draft();
    this.#errors.delete(key);
    const current = draft.document.entries[key];
    const apply = def.application || def.device || this.#key.dashboard ? "dashboards" : application ?? current?.apply ?? this.#scopeApplication;
    draft.edit(key, value === undefined ? undefined : { value, apply });
    this.requestUpdate();
  }

  async #save(draft: Draft): Promise<void> {
    if (this.#busy || this.#errors.size) return;
    const document = draft.document;
    this.#busy = true;
    this.#notice = "";
    this.#conflict = false;
    this.requestUpdate();
    try {
      await runtime.save(document);
      drafts.delete(keyOf(document));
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
    drafts.delete(keyOf(draft.document));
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

  #startPreview(draft: Draft, dashboard: string): void {
    if (!dashboard || runtime.safe || !runtime.snapshot.enabled || this.#errors.size) return;
    runtime.setPreview(draft.document, dashboard);
    navigate(`/${dashboard}`);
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
      <h2>Portée</h2>
      <p class="description">Choisissez qui possède le réglage, puis où il s’applique. Les profils personnels prennent le dessus sur les profils partagés, et cet appareil peut les surcharger.</p>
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
          @change=${(event: Event) => { this.#scopeApplication = (event.target as HTMLSelectElement).value as Application; }}>
          <option value="dashboards" ?selected=${!!this.#dashboard || this.#scopeApplication === "dashboards"}>Dashboards</option><option value="frontend" ?selected=${!this.#dashboard && this.#scopeApplication === "frontend"}>Tout Home Assistant</option>
        </select></label>
      </div>
      <p class="description">Un réglage déjà enregistré garde sa portée. Vous pouvez la changer directement dans sa ligne.</p>
      <div class="actions">
        <button @click=${() => this.#resetCurrent(draft)}>Tout réinitialiser dans ce profil</button>
        <button ?disabled=${this.#busy} @click=${() => void this.#resetOwner(this.#owner)}>Réinitialiser tous les profils de ce propriétaire</button>
      </div>
      ${this.#footer(draft, "Portée")}
    `;
  }

  #inherit(key: string, def: Definition, lower: Values): string {
    const value = lower[key];
    if (value !== undefined) return formatted(value, def);
    if (def.token) {
      const color = runtime.tokens.inherited(def.token);
      if (!color && def.token === "ha-card-background") return runtime.tokens.inherited("card-background-color");
      return color;
    }
    if (key === "wall.saverDelay") return "120 s";
    if (key === "wall.dimLevel") return "30 %";
    if (key === "wall.saverDim") return "78 %";
    return "";
  }

  #footer(draft: Draft, section: string) {
    return html`<div class="statusbar">
      <div>
        <span role="status">${this.#notice || (draft.dirty ? "Modifications non enregistrées" : "À jour")}</span>
        ${this.#conflict ? html`<button @click=${() => void this.#rebase(draft)}>Actualiser le brouillon</button>` : nothing}
      </div>
      <div class="actions" aria-label=${`Actions · ${section}`}>
        <button ?disabled=${!draft.dirty && !this.#errors.size || this.#busy} @click=${() => this.#cancel(draft)}>Annuler</button>
        <button class="primary" ?disabled=${!draft.dirty || this.#busy || !!this.#errors.size || this.#conflict}
          @click=${() => void this.#save(draft)}>${this.#busy ? "Enregistrement…" : "Enregistrer"}</button>
      </div>
    </div>`;
  }

  #settings(tab: ConfigTab, draft: Draft) {
    const profile = draft.document;
    const groups = sections[tab];
    const group = this.#groups[tab] ?? groups[0];
    const board = this.#dashboards();
    const sensors = Object.values(this.hass?.states ?? {}).filter((state) => state.entity_id.startsWith("binary_sensor."))
      .map((state): [string, string] => [state.entity_id, String(state.attributes.friendly_name ?? state.entity_id)]);
    const preferredBoard = profile.dashboard || this.#previewDashboard || board[0]?.[0] || "";
    const docs = runtime.documents;
    const mode = this.#mode || runtime.mode;
    const inherited = resolve(docs.filter((doc) => !sameKey(doc, profile)), preferredBoard || undefined, mode);
    const values = resolve(replaceDocument(docs, profile), preferredBoard || undefined, mode);
    const all = Object.entries(definitions).filter(([, def]) => def.group === group);
    const isPalette = group === "Palette";
    const fields = repeat(all, ([key]) => key, ([key, def]) => {
      const entryKey = this.#mode && def.modes ? `${key}@${this.#mode}` : key;
      const inheritedValue = def.modes && this.#mode && profile.entries[key] ? formatted(profile.entries[key]?.value, def) :
        this.#inherit(key, def, inherited);
      return controlRow({
        id: entryKey, entry: profile.entries[entryKey],
        def: key === "chart.style" && !verifiedBandData && profile.entries[entryKey]?.value !== "band" ?
          { ...def, choices: def.choices?.filter((choice) => choice !== "band") } : def,
        inherited: inheritedValue, raw: this.#errors.get(entryKey),
        dashboard: !!profile.dashboard, dashboards: board, sensors,
        set: (value, application) => this.#set(entryKey, def, value, application),
        invalid: (raw) => { this.#errors.set(entryKey, raw); this.requestUpdate(); },
      });
    });
    return html`<div class="layout">
      <section class="surface">
        <div class="section-title"><h2>${tabNames[tab]}</h2><small>${ownerNames[profile.owner]}${profile.dashboard ? ` · ${board.find(([id]) => id === profile.dashboard)?.[1] ?? profile.dashboard}` : ""}</small></div>
        <div class="form-grid">
          <label>Groupe <select .value=${group ?? ""} @change=${(event: Event) => {
            this.#groups[tab] = (event.target as HTMLSelectElement).value;
            this.requestUpdate();
          }}>${groups.map((name) => html`<option value=${name} ?selected=${name === group}>${name}</option>`)}</select></label>
          ${isPalette ? html`<label>Mode de couleur <select .value=${this.#mode} @change=${(event: Event) => {
            this.#mode = (event.target as HTMLSelectElement).value as "" | Mode;
            this.requestUpdate();
          }}><option value="" ?selected=${!this.#mode}>Clair et sombre</option><option value="light" ?selected=${this.#mode === "light"}>Clair</option><option value="dark" ?selected=${this.#mode === "dark"}>Sombre</option></select></label>` : nothing}
        </div>
        ${isPalette ? html`<div class="actions" style="margin-bottom:12px">
          <label>Couleur de départ <input type="color" .value=${this.#seed} @input=${(event: Event) => { this.#seed = (event.target as HTMLInputElement).value; }}></label>
          <button @click=${() => {
            const preset = generatePalette(this.#seed, mode);
            if (!preset) return;
            for (const [key, value] of Object.entries(preset)) {
              const entryKey = this.#mode ? `${key}@${this.#mode}` : key;
              draft.edit(entryKey, { value, apply: profile.dashboard ? "dashboards" : this.#scopeApplication });
              this.#errors.delete(entryKey);
            }
            this.requestUpdate();
          }}>Générer une palette</button>
        </div>` : nothing}
        ${group === "Graphiques" && !verifiedBandData ? html`<p class="description">Band devient disponible après le chargement de statistiques avec des bornes min/max dans Historique.</p>` : nothing}
        ${fields}
        <div class="actions" style="padding-block:8px">
          <button @click=${() => {
            const keys = Object.keys(profile.entries).filter((key) => all.some(([id]) => id === key.split("@")[0]));
            draft.reset(keys);
            for (const key of [...this.#errors.keys()]) if (all.some(([id]) => id === key.split("@")[0])) this.#errors.delete(key);
            this.requestUpdate();
          }}>Réinitialiser le groupe</button>
          <button @click=${() => {
            const keys = new Set(Object.entries(definitions).filter(([, def]) => groups.some((name) => name === def.group)).map(([id]) => id));
            draft.reset(Object.keys(profile.entries).filter((key) => keys.has(key.split("@")[0]!)));
            for (const key of [...this.#errors.keys()]) if (keys.has(key.split("@")[0]!)) this.#errors.delete(key);
            this.requestUpdate();
          }}>Réinitialiser la section</button>
        </div>
        ${this.#footer(draft, tabNames[tab])}
      </section>
      <aside class="surface preview" aria-label="Aperçu des réglages">
        <h2>Aperçu</h2>
        ${tab === "apparence" ? appearancePreview(values) : tab === "graphiques" ? gaugePreview(values, this.hass) : nothing}
        ${tab === "graphiques" ? html`<button @click=${() => this.#changeTab("historique")}>Ouvrir l’historique</button>` : nothing}
        ${tab === "mur" ? html`<button @click=${() => void this.#saverPreview(draft)}>Aperçu de la veille</button>
          <button @click=${async () => {
            const { clearWallPause } = await import("../wall/controller");
            clearWallPause();
            this.#notice = "Le mode mural reprendra sur les dashboards sélectionnés.";
            this.requestUpdate();
          }}>Reprendre le mode mural</button>` : nothing}
        <label class="setting-input">Dashboard d’essai <select .value=${preferredBoard} ?disabled=${!!profile.dashboard}
          @change=${(event: Event) => { this.#previewDashboard = (event.target as HTMLSelectElement).value; this.requestUpdate(); }}>
          ${board.map(([id, name]) => html`<option value=${id} ?selected=${id === preferredBoard}>${name}</option>`)}
        </select></label>
        <button ?disabled=${!preferredBoard || runtime.safe || !runtime.snapshot.enabled || !!this.#errors.size}
          @click=${() => this.#startPreview(draft, preferredBoard)}>Essayer sur le dashboard</button>
        <small>L’essai est temporaire. Le brouillon reste disponible au retour.</small>
      </aside>
    </div>`;
  }

  #diagnostics() {
    return html`
      <h2>Diagnostics</h2>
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

  #dataView(tab: "activite" | "historique") {
    if (this.#viewStatus[tab] !== "ready") return this.#viewStatus[tab] === "error" ?
      html`<p role="alert">La vue n’a pas pu se charger.</p><button @click=${() => { this.#prepareView(tab); this.requestUpdate(); }}>Réessayer</button>` :
      html`<p role="status">Chargement…</p>`;
    const hass = this.hass ?? runtime.hass;
    const dash = this.#previewDashboard || this.#dashboards()[0]?.[0];
    const draft = this.#draft();
    const values = runtime.safe || !runtime.snapshot.enabled ? {} : resolve(replaceDocument(runtime.documents, draft.document), dash, runtime.mode);
    return tab === "activite" ? html`<mha-theme-park-activity .hass=${hass}></mha-theme-park-activity>` :
      html`<mha-theme-park-history .hass=${hass} .preferences=${values} @mha-history-band=${() => { verifiedBandData = true; }}></mha-theme-park-history>`;
  }

  protected render() {
    const tab = this.#tab;
    const draft = this.#draft();
    return html`<div class="shell">
      <header><ha-menu-button .hass=${this.hass} label="Ouvrir le menu Home Assistant"></ha-menu-button>
        <ha-icon .icon=${"mdi:tune-variant"} aria-hidden="true"></ha-icon><h1>MHA Theme Park</h1></header>
      <nav aria-label="Sections de MHA Theme Park">
        ${(Object.keys(tabNames) as Tab[]).map((id) => html`<button aria-current=${id === tab ? "page" : nothing}
          @click=${() => this.#changeTab(id)}>${tabNames[id]}</button>`)}
      </nav>
      <main aria-label="Réglages et données de MHA Theme Park">
      ${runtime.safe ? html`<p role="status">Personnalisations suspendues dans cet onglet.</p>` : nothing}
      ${runtime.loaded && !runtime.snapshot.enabled ? html`<p role="status">L’interrupteur général suspend les personnalisations.</p>` : nothing}
      ${!runtime.loaded && tab !== "diagnostic" ? html`<p role="status">${runtime.failed ? "Les préférences sont indisponibles. Rechargez la page pour réessayer." : "Connexion aux préférences…"}</p>` :
        configTab(tab) ? this.#settings(tab, draft) : html`<section class="surface wide">
          ${tab === "portee" ? this.#scope(draft) : tab === "diagnostic" ? this.#diagnostics() : this.#dataView(tab)}
        </section>`}
      </main>
    </div>`;
  }
}

customElements.define("mha-theme-park-editor", ThemeParkEditor);
