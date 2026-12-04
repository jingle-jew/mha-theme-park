import { host } from "../ha";
import { sameValue } from "../draft";
import type { Environment, Runtime } from "../runtime";
import type { PreferenceMap } from "../registry";
import { type ChartProfile } from "../charts/profile";
import type { NativeChartEffect } from "../charts/echarts";
import type { GaugeEffect } from "../charts/gauge";
import type { WallController } from "../wall/controller";
import { DashboardControls, inEdit } from "./dashboard";
import { Icons } from "./icons";
import { acrossShadow, ShadowStyles, ShadowWatch } from "./shadow";
import { rulesFor, styleFlags } from "./styles";

const controls = ["ha-button", "ha-assist-chip", "ha-filter-chip", "ha-input-chip", "ha-chip", "ha-badge"];
const fields = ["ha-input", "ha-textarea", "ha-select", "ha-picker-combo-box"];
const tags = new Set(["ha-sidebar", "ha-config-navigation-list", "hui-root", "home-assistant-main", "ha-drawer",
  "ha-dialog", "ha-panel-logbook", "ha-panel-history",
  "ha-chart-base", "ha-gauge", "ha-card", ...controls, ...fields]);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function needsAdapters(env: Environment | undefined): boolean {
  return !!env && Object.keys(env.values).some((key) =>
    !key.startsWith("palette.") && !["shape.cards", "shape.badges"].includes(key));
}

export class Effects {
  #watch?: ShadowWatch;
  #styles = new ShadowStyles();
  #dashboards = new DashboardControls();
  #icons = new Icons();
  #charts = new Map<HTMLElement, NativeChartEffect>();
  #gauges = new Map<HTMLElement, GaugeEffect>();
  #chartLibrary?: typeof import("../charts/echarts");
  #profiles?: typeof import("../charts/profile");
  #gaugeLibrary?: typeof import("../charts/gauge");
  #wallLibrary?: typeof import("../wall/controller");
  #pending = new Set<string>();
  #unavailable = new Set<string>();
  #profile?: ChartProfile;
  #wall?: WallController;
  #environment?: Environment;
  #wrapper?: HTMLElement;
  #editObserver?: MutationObserver;
  #scheduled = 0;
  #themeVersion = 0;
  #styleVersion = -1;
  #cssEnabled = false;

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
      this.#watch = new ShadowWatch(tags, this.#defer);
      this.#watch.start(app);
      reduced.addEventListener("change", this.#defer);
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

    const roots = watch.of("hui-root");
    const dashboard = [...roots].find((element) => !!acrossShadow(element, "ha-panel-lovelace,ha-panel-home") && !element.hasAttribute("embedded"));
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
    this.#presence("Barre latérale", !!flags.sidebar, !!watch.of("ha-sidebar").size);
    this.#presence("Contrôles", !!flags.controls, controls.some((tag) => watch.of(tag).size));
    this.#presence("Champs", !!flags.fields, fields.some((tag) => watch.of(tag).size));
    this.#presence("Onglets", Object.keys(env.values).some((key) => key.startsWith("tabs.")), !!dashboard?.shadowRoot?.querySelector(".toolbar ha-tab-group"));
    this.#presence("Arrière-plan", Object.keys(env.values).some((key) => key.startsWith("background.")), !!dashboard?.shadowRoot?.querySelector("hui-view-background"));
    this.#presence("Cadre flottant", !!flags.frame, !!dashboard?.shadowRoot?.querySelector("hui-view-container"));
    this.#presence("Flou des dialogues", !!flags.dialog, !!watch.of("ha-dialog").size);
    this.#presence("Activité native", env.values["native.activity"] === true, !!watch.of("ha-panel-logbook").size);
    this.#presence("Historique natif", env.values["native.history"] === true, !!watch.of("ha-panel-history").size);
    try { this.#runIcons(env, watch); } catch { this.runtime.report("Icônes", "erreur"); }
    try { this.#runCharts(env, watch); } catch { this.runtime.report("Graphiques", "erreur"); }
    try { this.#runGauges(env, watch); } catch { this.runtime.report("Jauges", "erreur"); }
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

  #runCharts({ values, route }: Environment, watch: ShadowWatch): void {
    const label = "Graphiques";
    const requested = Object.keys(values).some((key) => key.startsWith("chart.") && key !== "chart.details");
    if (requested && !this.#chartLibrary && !this.#pending.has(label) && !this.#unavailable.has(label)) {
      this.#load(label, Promise.all([import("../charts/echarts"), import("../charts/profile")]), ([lib, profile]) => {
        this.#chartLibrary = lib;
        this.#profiles = profile;
      });
    }
    const targets = new Set<HTMLElement>();
    if (requested && this.#chartLibrary && this.#profiles) {
      const profile = this.#profiles.chartProfile(values, reduced.matches);
      if (!sameValue(profile, this.#profile)) this.#profile = profile;
      for (const node of watch.of("ha-chart-base")) {
        const detail = acrossShadow(node, "ha-more-info-dialog,ha-more-info-history,more-info-content");
        if (detail && values["chart.details"] !== true) continue;
        if (!detail && !route.dashboard && !acrossShadow(node, "ha-panel-history")) continue;
        if (!acrossShadow(node, "state-history-chart-line,statistics-chart")) continue;
        targets.add(node);
        try {
          let adapter = this.#charts.get(node);
          if (!adapter) {
            adapter = new this.#chartLibrary.NativeChartEffect(node, this.#defer);
            this.#charts.set(node, adapter);
          }
          adapter.apply(this.#profile!);
        } catch {
          this.#charts.get(node)?.dispose();
          this.#charts.delete(node);
        }
      }
    }
    for (const [node, chart] of this.#charts) {
      if (targets.has(node)) continue;
      chart.dispose();
      this.#charts.delete(node);
    }
    const statuses = [...this.#charts.values()].map((chart) => chart.status);
    this.runtime.report(label, !requested ? "inactif" : this.#unavailable.has(label) ? "erreur" :
      statuses.includes("repli natif") ? "repli natif" : statuses.includes("actif") ? "actif" : "cible absente");
  }

  #runGauges({ values, hass }: Environment, watch: ShadowWatch): void {
    const label = "Jauges";
    const requested = Object.keys(values).some((key) => key.startsWith("gauge."));
    if (requested && !this.#gaugeLibrary && !this.#pending.has(label) && !this.#unavailable.has(label)) {
      this.#load(label, import("../charts/gauge"), (lib) => { this.#gaugeLibrary = lib; });
    }
    const targets = requested ? watch.of("ha-gauge") : new Set<HTMLElement>();
    let matches = 0;
    if (this.#gaugeLibrary) for (const node of targets) {
      try {
        let adapter = this.#gauges.get(node);
        if (!adapter) {
          adapter = new this.#gaugeLibrary.GaugeEffect(node, this.#defer);
          this.#gauges.set(node, adapter);
        }
        if (adapter.apply(values, hass)) matches++;
      } catch {
        this.#gauges.get(node)?.dispose();
        this.#gauges.delete(node);
      }
    }
    for (const [node, gauge] of this.#gauges) {
      if (targets.has(node)) continue;
      gauge.dispose();
      this.#gauges.delete(node);
    }
    this.runtime.report(label, !requested ? "inactif" : this.#unavailable.has(label) ? "erreur" :
      !targets.size ? "cible absente" : matches < targets.size ? "repli natif" : "actif");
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
    cancelAnimationFrame(this.#scheduled);
    this.#scheduled = 0;
    reduced.removeEventListener("change", this.#defer);
    window.removeEventListener("mha-wall-resume", this.#resume);
    this.#editObserver?.disconnect();
    this.#wrapper = undefined;
    this.#watch?.dispose();
    this.#watch = undefined;
    this.#styles.prune();
    this.#styleVersion = -1;
    this.#cssEnabled = false;
    this.#dashboards.prune();
    this.#icons.prune(new Set());
    for (const chart of this.#charts.values()) chart.dispose();
    this.#charts.clear();
    for (const gauge of this.#gauges.values()) gauge.dispose();
    this.#gauges.clear();
    this.#wall?.dispose();
    this.#wall = undefined;
    for (const feature of this.runtime.diagnostics.keys()) this.runtime.report(feature, "inactif");
  }
}
