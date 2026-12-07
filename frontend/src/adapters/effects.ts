import { host } from "../ha";
import type { Environment, Runtime } from "../runtime";
import type { PreferenceMap } from "../registry";
import type { WallController } from "../wall/controller";
import { DashboardControls, inEdit } from "./dashboard";
import { DialogScrims } from "./dialog-scrim";
import { NativeBackgroundHeader } from "./native-background";
import { Icons } from "./icons";
import { hasHeaderAppearance, NativeHeaderBand, nativeHeaderHosts } from "./header";
import { acrossShadow, ShadowStyles, ShadowWatch } from "./shadow";
import { SidebarTitle } from "./sidebar";
import { rulesFor, styleFlags } from "./styles";
import { NativeCharts, chartRequested } from "./charts";
import { NativeGauges, gaugeRequested } from "./gauges";

const controls = ["ha-button", "ha-assist-chip", "ha-filter-chip", "ha-input-chip", "ha-chip", "ha-badge"];
const fields = ["ha-input", "ha-textarea", "ha-select", "ha-picker-combo-box", "ha-picker-field"];
const tags = new Set(["ha-sidebar", "ha-config-navigation-list", "hui-root", "home-assistant-main", "ha-drawer",
  "hass-subpage", "hass-tabs-subpage", "ha-top-app-bar-fixed", "ha-two-pane-top-app-bar-fixed", "ha-panel-app",
  "ha-dialog", "wa-dialog", "ha-panel-logbook", "ha-panel-history", "ha-panel-todo", "ha-generic-picker", "ha-theme-settings",
  "hui-heading-card", "ha-card", "ha-chart-base", "ha-gauge", "hui-map-card", "hui-map-overview", "ha-map", "ha-panel-calendar", "ha-media-browser-thumbnail", "ha-media-player-browse", ...controls, ...fields]);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const headerHosts = new Set(["home-assistant-main", "hui-root", "ha-top-app-bar-fixed",
  "ha-two-pane-top-app-bar-fixed", "hass-subpage", "hass-tabs-subpage", "ha-panel-app"]);

export function needsAdapters(env: Environment | undefined): boolean {
  return !!env && Object.keys(env.values).length > 0;
}

export class Effects {
  #watch?: ShadowWatch;
  #styles = new ShadowStyles();
  #dashboards = new DashboardControls();
  #dialogScrims = new DialogScrims();
  #nativeBackground = new NativeBackgroundHeader();
  #nativeHeaderBand = new NativeHeaderBand();
  #icons = new Icons();
  #sidebarTitle = new SidebarTitle();
  #charts = new NativeCharts(() => this.#defer());
  #gauges = new NativeGauges();
  #wallLibrary?: typeof import("../wall/controller");
  #pending = new Set<string>();
  #unavailable = new Set<string>();
  #wall?: WallController;
  #environment?: Environment;
  #wrapper?: HTMLElement;
  #editObserver?: MutationObserver;
  #scheduled = 0;
  #themeVersion = 0;
  #styleVersion = -1;
  #cssEnabled = false;
  #pickerOffsets = new Map<HTMLElement & { distance: number }, number>();

  constructor(private runtime: Runtime) {}

  #defer = (): void => {
    if (!this.#scheduled) this.#scheduled = requestAnimationFrame(() => {
      this.#scheduled = 0;
      this.#sync();
    });
  };

  apply(env: Environment | undefined): void {
    this.#environment = env;
    this.#themeVersion++;
    if (!needsAdapters(env)) {
      this.#clear();
      return;
    }
    const app = host();
    if (!this.#watch && app) {
      this.#watch = new ShadowWatch(tags, this.#defer, (root) => {
        const values = this.#environment?.values;
        if (!values || (!hasHeaderAppearance(values) && values["sidebar.floating"] !== true) || !headerHosts.has(root.host.localName)) return;
        // Shadow roots are discovered before paint, so the header can use its
        // resolved colors on the first frame without waiting for the batched sync.
        try { this.#styles.apply(root, rulesFor(root, values, styleFlags(values))); }
        catch { this.runtime.report("Styles", "erreur"); }
      });
      this.#watch.start(app);
      reduced.addEventListener("change", this.#defer);
      window.addEventListener("resize", this.#defer);
      window.addEventListener("mha-wall-resume", this.#resume);
    }
    this.#sync();
  }

  #resume = (): void => this.#wall?.resume();

  #load<T>(key: string, download: Promise<T>, ready: (module: T) => void): void {
    this.#pending.add(key);
    void download.then(ready).catch(() => {
      this.#unavailable.add(key);
      this.runtime.report(key, "erreur");
    }).finally(() => {
      this.#pending.delete(key);
      this.#defer();
    });
  }

  #sync(): void {
    const env = this.#environment;
    const watch = this.#watch;
    if (!env || !watch) return;
    const flags = styleFlags(env.values);
    const charts = this.#charts.apply(watch.of("ha-chart-base"), env.values);
    const gauges = this.#gauges.apply(watch.of("ha-gauge"), env.values);
    this.runtime.report("Graphiques", !chartRequested(env.values) ? "inactif" : charts.count ? "actif" : charts.fallback ? "repli natif" : "cible absente");
    this.runtime.report("Jauges", !gaugeRequested(env.values) ? "inactif" : gauges.count ? "actif" : gauges.fallback ? "repli natif" : "cible absente");
    const enabled = Object.values(flags).some(Boolean);
    if (!enabled && this.#cssEnabled) this.#styles.prune();
    if (enabled) {
      const roots = this.#themeVersion !== this.#styleVersion ? watch.roots.keys() : watch.dirty;
      for (const root of roots) {
        try { this.#styles.apply(root, rulesFor(root, env.values, flags)); }
        catch { this.runtime.report("Styles", "erreur"); }
      }
      this.#styleVersion = this.#themeVersion;
      this.#styles.prune(watch.roots);
    }
    this.#cssEnabled = enabled;
    watch.dirty.clear();
    const popovers = new Set<HTMLElement & { distance: number }>();
    if (flags.menus || flags.fields) for (const picker of watch.of("ha-generic-picker")) {
      const popover = picker.shadowRoot?.querySelector<HTMLElement & { distance: number }>("wa-popover");
      const field = picker.shadowRoot?.querySelector<HTMLElement>("#picker");
      if (!popover || !field || typeof popover.distance !== "number") continue;
      if (!this.#pickerOffsets.has(popover)) this.#pickerOffsets.set(popover, popover.distance);
      popovers.add(popover);
      const search = picker.shadowRoot?.querySelector("ha-picker-combo-box")?.shadowRoot?.querySelector("ha-input-search");
      const body = (popover as HTMLElement & { body?: HTMLElement }).body;
      const inset = search && body ? Math.max(0, search.getBoundingClientRect().top - body.getBoundingClientRect().top) : 0;
      popover.distance = -field.getBoundingClientRect().height - inset;
    }
    for (const [popover, distance] of this.#pickerOffsets) if (!popovers.has(popover)) {
      popover.distance = distance;
      this.#pickerOffsets.delete(popover);
    }

    const roots = watch.of("hui-root");
    const dashboard = [...roots].find((element) => !!acrossShadow(element, "ha-panel-lovelace,ha-panel-home") && !element.hasAttribute("embedded"));
    this.#nativeBackground.apply(dashboard, env.values);
    const main = [...watch.of("home-assistant-main")][0];
    try {
      this.#nativeHeaderBand.apply(main, nativeHeaderHosts.flatMap(tag => [...watch.of(tag)]),
        !!flags.floatingSidebar && !env.route.dashboard);
    } catch { this.#nativeHeaderBand.clear(); this.runtime.report("Styles", "erreur"); }
    const wrapper = dashboard?.shadowRoot?.querySelector<HTMLElement>(".toolbar")?.parentElement?.parentElement ?? undefined;
    if (wrapper !== this.#wrapper) {
      this.#editObserver?.disconnect();
      this.#wrapper = wrapper;
      if (wrapper) {
        this.#editObserver = new MutationObserver(this.#defer);
        this.#editObserver.observe(wrapper, { attributes: true, attributeFilter: ["class"] });
      }
    }
    try {
      const active = flags.dashboard && dashboard && env.route.dashboard;
      const mounted = active ? this.#dashboards.apply(dashboard!, env.values, env.hass, env.route.dashboard!) : false;
      this.#dashboards.prune(active ? new Set([dashboard!]) : undefined);
      this.runtime.report("Dashboard", !flags.dashboard ? "inactif" : mounted ? "actif" : "cible absente");
    } catch {
      if (dashboard) this.#dashboards.remove(dashboard);
      this.runtime.report("Dashboard", "erreur");
    }
    this.#presence("Cartes", !!flags.cards, !!watch.of("ha-card").size);
    const sidebars = watch.of("ha-sidebar");
    const title = env.values["sidebar.title"];
    const titled = this.#sidebarTitle.apply(sidebars, typeof title === "string" ? title : undefined);
    this.#presence("Barre latérale", !!flags.sidebar || !!flags.floatingSidebar || typeof title === "string",
      (flags.sidebar || flags.floatingSidebar) && !!sidebars.size || titled);
    this.#presence("Contrôles", !!flags.controls, controls.some((tag) => watch.of(tag).size));
    this.#presence("Champs", !!flags.fields, fields.some((tag) => watch.of(tag).size));
    this.#presence("Onglets", Object.keys(env.values).some((key) => key.startsWith("tabs.")), !!dashboard?.shadowRoot?.querySelector(".toolbar ha-tab-group"));
    this.#presence("Arrière-plan", Object.keys(env.values).some((key) => key.startsWith("background.")), !!dashboard?.shadowRoot?.querySelector("hui-view-background"));
    this.#presence("Cadre flottant", !!flags.frame, !!dashboard?.shadowRoot?.querySelector("hui-view-container"));
    this.#presence("Flou des dialogues", !!flags.dialog, !!watch.of("ha-dialog").size);
    this.#dialogScrims.apply(watch.of("wa-dialog"), !!flags.dialog);
    this.#presence("Activité native", env.values["native.activity"] === true, !!watch.of("ha-panel-logbook").size);
    this.#presence("Historique natif", env.values["native.history"] === true, !!watch.of("ha-panel-history").size);
    this.#presence("Listes de tâches", env.values["native.todo"] === true, !!watch.of("ha-panel-todo").size);
    try { this.#runIcons(env, watch); } catch { this.runtime.report("Icônes", "erreur"); }
    try { this.#runWall(env, watch, dashboard); } catch { this.runtime.report("Mode mural", "erreur"); }
  }

  #presence(feature: string, requested: boolean, present: boolean): void {
    this.runtime.report(feature, !requested ? "inactif" : present ? "actif" : "cible absente");
  }

  #runIcons(env: Environment, watch: ShadowWatch): void {
    const { values, route } = env;
    let matches = 0;
    const active = new Set<ShadowRoot>();
    const sidebar = values["icons.sidebar"] as PreferenceMap | undefined;
    const settings = values["icons.settings"] as PreferenceMap | undefined;
    for (const [tag, entries] of [["ha-sidebar", sidebar], ["ha-config-navigation-list", route.settings ? settings : undefined]] as const) {
      if (!entries) continue;
      for (const target of watch.of(tag)) {
        if (!target.shadowRoot) continue;
        active.add(target.shadowRoot);
        matches += this.#icons.apply(target.shadowRoot, entries);
      }
    }
    this.#icons.prune(active);
    this.runtime.report("Icônes", !settings && !sidebar ? "inactif" : matches ? "actif" : "cible absente");
  }

  #runWall(env: Environment, watch: ShadowWatch, dashboard?: HTMLElement): void {
    const label = "Mode mural";
    const requested = env.values["wall.enabled"] === true && !!env.route.dashboard;
    if (requested && !this.#wallLibrary && !this.#pending.has(label) && !this.#unavailable.has(label)) {
      this.#load(label, import("../wall/controller"), (lib) => { this.#wallLibrary = lib; });
    }
    if (requested && this.#wallLibrary && !this.#wall) this.#wall = new this.#wallLibrary.WallController(this.#defer);
    const main = [...watch.of("home-assistant-main")][0];
    const drawer = main?.shadowRoot?.querySelector<HTMLElement>("ha-drawer") ?? undefined;
    this.#wall?.apply(env, { main, drawer, dashboard });
    this.runtime.report(label, this.#unavailable.has(label) && requested ? "erreur" :
      this.#wall?.status ?? (requested && dashboard && !inEdit(dashboard) ? "cible absente" : "inactif"));
  }

  #clear(): void {
    this.#charts.clear();
    this.#gauges.clear();
    for (const [popover, distance] of this.#pickerOffsets) popover.distance = distance;
    this.#pickerOffsets.clear();
    cancelAnimationFrame(this.#scheduled);
    this.#scheduled = 0;
    reduced.removeEventListener("change", this.#defer);
    window.removeEventListener("resize", this.#defer);
    window.removeEventListener("mha-wall-resume", this.#resume);
    this.#editObserver?.disconnect();
    this.#wrapper = undefined;
    this.#watch?.dispose();
    this.#watch = undefined;
    this.#styles.prune();
    this.#dialogScrims.apply(new Set(), false);
    this.#nativeBackground.clear();
    this.#nativeHeaderBand.clear();
    this.#styleVersion = -1;
    this.#cssEnabled = false;
    this.#dashboards.prune();
    this.#icons.prune(new Set());
    this.#sidebarTitle.apply(new Set(), undefined);
    this.#wall?.dispose();
    this.#wall = undefined;
    for (const feature of this.runtime.diagnostics.keys()) this.runtime.report(feature, "inactif");
  }
}
