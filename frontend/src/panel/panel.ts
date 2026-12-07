import { html, LitElement, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { Draft } from "../draft";
import { isDashboard, navigate, type Hass } from "../ha";
import { getDocument, replaceDocument, resolve, sameKey, type DocumentKey, type Owner } from "../preferences";
import { definitions, sections, type Application, type Definition, type Mode, type Value, type Values } from "../registry";
import { runtime } from "../runtime";
import { inheritedAppearance } from "../adapters/inheritance";
import type { ScreenSaver } from "../wall/saver";
import { generatePalette, palettes } from "./palette";
import { appearancePreview } from "./preview";
import { controlRow, formatted } from "./setting-control";
import { panelStyles } from "./styles";

const tabNames = {
  apparence: "Apparence", interface: "Interface", mur: "Mur",
  portee: "Portée", diagnostic: "Diagnostics",
};

const tabIcons = {
  apparence: "mdi:palette-outline", interface: "mdi:layers-outline",
  mur: "mdi:monitor-dashboard", portee: "mdi:target", diagnostic: "mdi:cog-outline",
};

const descriptions: Record<string, string> = {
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

type Tab = keyof typeof tabNames;
const ownerNames: Record<Owner, string> = { personal: "Mes préférences", shared: "Partagé", device: "Cet appareil" };
const configTabs = ["apparence", "interface", "mur"] as const;
type ConfigTab = typeof configTabs[number];
const drafts = new Map<string, Draft>();
let lastActor: string | undefined;
let selectedTab: Tab = "apparence";
let selectedOwner: Owner = "personal";
let selectedDashboard = "";
let selectedApplication: Application = "frontend";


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
  #scopeApplication: Application = selectedApplication;
  #mode: "" | Mode = "";
  #errors = new Map<string, string>();
  #notice = "";
  #conflict = false;
  #busy = false;
  #seed = "#6d8e7a";
  #previewDashboard = "";
  #saver?: ScreenSaver;

  constructor() { super(); this.narrow = false; }

  connectedCallback(): void {
    super.connectedCallback();
    runtime.addEventListener("change", this.#runtimeChanged);
    runtime.addEventListener("effects", this.#runtimeChanged);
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
        this.#owner = selectedOwner = "personal";
        this.#dashboard = selectedDashboard = "";
        this.#scopeApplication = selectedApplication = "frontend";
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
    return Object.entries((this.hass ?? runtime.hass)?.panels ?? {}).filter(([, panel]) => isDashboard(panel))
      .map(([id, panel]) => [id, id === "home" ? "Accueil" : panel.title || (id === "lovelace" ? "Aperçu" : id)]);
  }

  #changeTab(tab: Tab): void {
    if (this.#tab !== tab) {
      this.#notice = "";
      this.#conflict = false;
      this.#errors.clear();
    }
    this.#tab = selectedTab = tab;
    this.requestUpdate();
  }

  #set(key: string, def: Definition, value: Value | undefined, application?: Application): void {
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

  #startPreview(draft: Draft, path: string): void {
    if (!this.#canPreview(path)) return;
    runtime.setPreview(draft.document, path);
    navigate(`/${path}`);
  }

  #canPreview(path: string): boolean {
    return !!path && !runtime.safe && runtime.snapshot.enabled && !this.#errors.size;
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

  #resetGroups(draft: Draft, groups: readonly string[], label = "Réinitialiser ce groupe") {
    const matches = (key: string) => groups.includes(definitions[key.split("@")[0] ?? ""]?.group ?? "");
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
          <div><h3 id="palette-title">Palette</h3><p class="description">Des nuances accordées, du fond aux accents.</p></div>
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
      <div class="section-title"><div><h3 id="shapes-title">Formes</h3><p class="description">L’arrondi des cartes et des commandes.</p></div></div>
      <div class="preset-grid shape-grid">
        ${shapes.map((shape) => {
          const radii = shapeValues(shape);
          return html`<button class="preset" type="button"
            aria-pressed=${shapeKeys.every((key, index) => values[key] === radii[index])}
            @click=${() => shapeKeys.forEach((key, index) => this.#set(key, definitions[key]!, radii[index]))}>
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

  #settings(tab: ConfigTab, draft: Draft) {
    const profile = draft.document;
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
    const values = resolve(replaceDocument(docs, profile), preferredBoard || undefined, mode);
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
      .filter(([key, def]) => def.group === group && key !== exclude &&
        (floatingSidebar || !floatingSidebarFields.includes(key) || this.#errors.has(key)) &&
        (!floatingSidebar || key !== "sidebar.shadow"))
      .map(([key, def]) => field(key, def));
    const accordion = (group: string, name = group) => html`<details class="tuning">
      <summary>${name}</summary>
      ${group === "Palette" && !this.#mode ? html`<p class="description">Une couleur choisie ici s’applique aux deux modes.</p>` : nothing}
      ${fields(group)}
      ${this.#resetGroups(draft, [group])}
    </details>`;
    const shortcuts = (path: string, name: string) => html`<button class="secondary" ?disabled=${!this.#canPreview(path)}
      @click=${() => this.#startPreview(draft, path)}>${name}${glyph("mdi:arrow-top-right")}</button>`;
    const primaryInterface = ["frame.enabled", "header.actions"] as const;
    const interfaceFields = html`
      <section class="surface" aria-labelledby="structure-title">
        <h3 id="structure-title">Structure</h3>
        ${primaryInterface.map((key) => field(key, definitions[key]!))}
        <details class="subsection"><summary>Dimensions du cadre</summary>${fields("Cadre flottant", "frame.enabled")}
          ${this.#resetGroups(draft, ["Cadre flottant"])}</details>
      </section>
      <section class="surface" aria-labelledby="dialog-title">
        <h3 id="dialog-title">Dialogues</h3>
        ${fields("Dialogues")}
        ${this.#resetGroups(draft, ["Dialogues"])}
      </section>
      <section class="surface" aria-labelledby="native-title">
        <h3 id="native-title">Pages natives</h3>
        ${profile.dashboard ? html`<p class="description">Pour personnaliser ces pages, ouvrez la portée « Tous les dashboards ».</p>
          <button class="secondary" @click=${() => this.#selectScope(profile.owner)}>Ouvrir ce profil</button>` : fields("Pages natives")}
        ${this.#resetGroups(draft, ["Pages natives"])}
      </section>`;
    return html`<div class="layout">
      <div class="settings-column">
        ${tab === "apparence" ? html`
          ${this.#palette(draft, values, mode)}
          ${this.#shapes(draft, values)}
          <section class="surface tuning-stack" aria-label="Réglages détaillés">
            ${accordion("Palette", "Couleurs individuelles")}
            ${accordion("Formes", "Rayons individuels")}
            ${accordion("Cartes")}
            ${accordion("Arrière-plan")}
          </section>` : tab === "interface" ? html`
          ${interfaceFields}
          <section class="surface tuning-stack" aria-label="Réglages détaillés">
            ${sections.interface.slice(3).map((group) => group === "En-tête"
              ? html`<details class="tuning"><summary>En-tête</summary>${fields(group, "header.actions")}
                ${this.#resetGroups(draft, [group])}</details>` : accordion(group))}
          </section>` : html`
          <section class="surface tuning-stack" aria-label=${tabNames[tab]}>
            ${sections[tab].map((group, index) => html`<details class="tuning" ?open=${index === 0}>
              <summary>${group}</summary>
              ${fields(group)}${this.#resetGroups(draft, [group])}
            </details>`)}
          </section>`}
        ${this.#resetGroups(draft, sections[tab], "Réinitialiser cette section")}
      </div>
      <aside class="surface preview" aria-label="Aperçu des réglages">
        <div class="section-title">
          <h3>${tab === "mur" ? "Essayer le mode mural" : "Aperçu"}</h3>
          ${tab === "apparence" || tab === "interface" ? html`<small>Exemple · ${mode === "dark" ? "Sombre" : "Clair"}</small>` : nothing}
        </div>
        ${tab === "apparence" || tab === "interface" ? appearancePreview(values, mode, runtime.mode) : nothing}
        <div class="try">
          <label for="preview-dashboard">Dashboard d’essai</label>
          <select id="preview-dashboard" .value=${preferredBoard} ?disabled=${!!profile.dashboard}
            @change=${(event: Event) => { this.#previewDashboard = (event.target as HTMLSelectElement).value; this.requestUpdate(); }}>
            ${board.map(([id, name]) => html`<option value=${id} ?selected=${id === preferredBoard}>${name}</option>`)}
          </select>
          ${shortcuts(preferredBoard, "Essayer sur le dashboard")}
          ${tab === "interface" && !profile.dashboard ? html`<div class="native-links">
            ${nativePages.filter(([id]) => (this.hass ?? runtime.hass)?.panels?.[id])
              .map(([id, name]) => shortcuts(id, `Essayer dans ${name}`))}
          </div>` : nothing}
          ${tab === "mur" ? html`<button class="secondary" @click=${() => void this.#saverPreview(draft)}>Aperçu de la veille</button>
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

  protected render() {
    const tab = this.#tab;
    const draft = this.#draft();
    const ownerLabel = ownerNames[this.#key.owner];
    const target = this.#key.dashboard;
    const scopeLabel = target ? this.#dashboards().find(([id]) => id === target)?.[1] ?? target : ownerLabel;
    return html`<div class="shell" data-mode=${runtime.mode} ?data-narrow=${this.narrow}>
      <ha-top-app-bar-fixed .narrow=${this.narrow}>
        <h1 slot="title">MHA Theme Park</h1>
        <button slot="actionItems" class="scope-button secondary" aria-label=${`Portée actuelle · ${scopeLabel}`}
          @click=${() => this.#changeTab("portee")}>
          ${glyph("mdi:account-circle-outline")}<span>${scopeLabel}</span>${glyph("mdi:chevron-down")}
        </button>
        <div class="top">
        <nav aria-label="Sections de MHA Theme Park">
          ${(Object.keys(tabNames) as Tab[]).map((id) => html`<button aria-current=${id === tab ? "page" : nothing}
            @click=${() => this.#changeTab(id)}>${glyph(tabIcons[id])}<span>${tabNames[id]}</span></button>`)}
        </nav>
      </div>
      <main aria-label="Réglages de MHA Theme Park">
        <div class="intro">
          <h2>${tabNames[tab]}</h2>
          ${tab === "apparence" ? html`<p>Composez le style de votre interface, en clair et en sombre.</p>` :
            tab === "interface" ? html`<p>Ajustez le cadre, les fenêtres et les pages de Home Assistant.</p>` : nothing}
        </div>
        ${runtime.safe ? html`<p class="banner" role="status">Personnalisations suspendues dans cet onglet.</p>` : nothing}
        ${runtime.loaded && !runtime.snapshot.enabled ? html`<p class="banner" role="status">L’interrupteur général suspend les personnalisations.</p>` : nothing}
        ${!runtime.loaded && tab !== "diagnostic" ? html`<p role="status">${runtime.failed ? "Les préférences sont indisponibles. Rechargez la page pour réessayer." : "Connexion aux préférences…"}</p>` :
          configTab(tab) ? this.#settings(tab, draft) : html`<section class="surface wide">${tab === "portee" ? this.#scope(draft) : this.#diagnostics()}</section>`}
        ${runtime.loaded && tab !== "diagnostic" ? this.#footer(draft, tabNames[tab]) : nothing}
      </main>
      </ha-top-app-bar-fixed>
    </div>`;
  }
}

customElements.define("mha-theme-park-editor", ThemeParkEditor);
