import { host } from "../ha";
import type { Environment, Runtime } from "../runtime";
import type { PreferenceMap } from "../registry";
import type { ScreenSaverController } from "../screensaver/controller";
import { DashboardControls } from "./dashboard";
import { DialogScrims } from "./dialog-scrim";
import { mobileLayout, NativeHeaderBand, nativeHeaderHosts } from "./header";
import { HeaderClock } from "./header-clock";
import { NativeBackgroundHeader } from "./native-background";
import { MenuLabels } from "./icon-targets";
import { Icons } from "./icons";
import { acrossShadow, ShadowStyles, ShadowWatch } from "./shadow";
import { ProfileModeButtons } from "./profile-mode";
import { SidebarTitle, DrawerPosition } from "./sidebar";
import { CustomPanelLayouts, customPanelLayoutTags } from "./floating-panels";
import { rulesFor, styleFlags } from "./styles";
import { CalendarHeader } from "./calendar-header";
import { CalendarMonth } from "./calendar-month";
import { CalendarEvents } from "./calendar-events";
import { NativeCharts, chartRequested } from "./charts";
import { NativeGauges, gaugeRequested } from "./gauges";
import { gaugesAvailable } from "../modules/availability";
import { RecordsPeriod } from "./records-period";
import { ActivityFade } from "./activity-fade";
import { SettingsAlerts } from "./settings-alerts";

const controls = ["ha-button", "ha-assist-chip", "ha-filter-chip", "ha-input-chip", "ha-chip", "ha-badge"];
const fields = ["ha-input", "ha-textarea", "ha-select", "ha-picker-combo-box", "ha-picker-field", "ha-dropdown", "ha-generic-picker"];
const tags = new Set(["ha-sidebar", "ha-config-navigation-list", "ha-config-info", "ha-config-dashboard", "hui-root", "home-assistant-main", "ha-drawer", "notification-drawer", "ha-header-bar",
  "notification-item", "persistent-notification-item", "notification-item-template",
  "hass-loading-screen", "hass-tabs-subpage-data-table", "ha-data-table", ...customPanelLayoutTags, "ha-panel-app",
  "ha-dialog", "wa-dialog", "ha-panel-logbook", "ha-logbook-renderer", "ha-panel-history", "ha-panel-todo", "ha-generic-picker", "ha-theme-settings",
  "hui-heading-card", "ha-card", "ha-chart-base", ...(gaugesAvailable?["ha-gauge"]:[]), "hui-map-card", "hui-map-overview", "ha-map", "ha-panel-calendar", "ha-full-calendar", "ha-panel-media-browser", "ha-media-browser-thumbnail", "ha-media-player-browse", ...controls, ...fields]);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function needsAdapters(env: Environment | undefined): boolean {
  return !!env && Object.keys(env.values).length > 0;
}

export class Effects {
  #watch?: ShadowWatch;
  #styles = new ShadowStyles();
  #dashboards = new DashboardControls();
  #energyControls = new DashboardControls();
  #dialogScrims = new DialogScrims();
  #nativeHeaderBand = new NativeHeaderBand();
  #headerClock = new HeaderClock();
  #nativeBackground = new NativeBackgroundHeader();
  #labels = new MenuLabels();
  #icons = new Icons();
  #sidebarTitle = new SidebarTitle();
  #drawerPosition = new DrawerPosition();
  #profileModes = new ProfileModeButtons();
  #settingsAlerts = new SettingsAlerts();
  #recordsPeriod = new RecordsPeriod();
  #activityFade = new ActivityFade();
  #calendarHeader = new CalendarHeader();
  #calendarMonth = new CalendarMonth();
  #calendarEvents = new CalendarEvents();
  #charts = new NativeCharts(() => this.#defer());
  #gauges = new NativeGauges();
  #saverLibrary?: typeof import("../screensaver/controller");
  #pending = new Set<string>();
  #unavailable = new Set<string>();
  #saver?: ScreenSaverController;
  #environment?: Environment;
  #wrapper?: HTMLElement;
  #editObserver?: MutationObserver;
  #scheduled = 0;
  #themeVersion = 0;
  #styleVersion = -1;
  #styledMobile?: boolean;
  #cssEnabled = false;
  #pickerOffsets = new Map<HTMLElement & { distance: number }, number>();

  constructor(private runtime: Runtime) {}

  #defer = (): void => {
    if (!this.#scheduled) this.#scheduled = requestAnimationFrame(() => {
      this.#scheduled = 0;
      this.#sync();
    });
  };

  #customPanelLayouts = new CustomPanelLayouts(this.#defer);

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
        if (!values) return;
        // Paint every discovered/updated surface before the next frame.
        // Keep geometry measurements and DOM controllers in the batched sync.
        try { this.#styles.apply(root, rulesFor(root, values, styleFlags(values))); }
        catch { this.runtime.report("Styles", "error"); }
      });
      this.#watch.start(app);
      reduced.addEventListener("change", this.#defer);
      window.addEventListener("resize", this.#defer);
    }
    this.#sync();
  }

  #load<T>(key: string, download: Promise<T>, ready: (module: T) => void): void {
    this.#pending.add(key);
    void download.then(ready).catch(() => {
      this.#unavailable.add(key);
      this.runtime.report(key, "error");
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
    const main = [...watch.of("home-assistant-main")][0];
    this.#customPanelLayouts.apply(watch, main, !!(flags.floatingSidebar || flags.detachedHeader || flags.headerClock));
    if(flags.profileMode)this.#profileModes.apply(watch.of("ha-theme-settings"));
    else this.#profileModes.clear();
    try {
      const alerts=this.#settingsAlerts.apply(env.route.settings?watch.of("ha-config-dashboard"):new Set(),env.values,env.hass?.user?.id??"local",env.hass?.language??"en",this.runtime.hass??env.hass);
      this.#presence("Settings alerts",env.values["native.collapsibleAlerts"]===true,alerts>0);
    } catch {this.#settingsAlerts.clear();this.runtime.report("Settings alerts","error");}
    this.#drawerPosition.apply(watch.of("ha-drawer"), env.values);
    try {
      if (env.values["native.calendar"] === true) this.#calendarHeader.apply(watch.of("ha-panel-calendar"), this.runtime.hass ?? env.hass);
      else this.#calendarHeader.clear();
    } catch { this.#calendarHeader.clear(); this.runtime.report("Calendar", "native fallback"); }
    try { this.#calendarMonth.apply(watch.of("ha-full-calendar"),env.values); }
    catch { this.#calendarMonth.clear(); this.runtime.report("Calendar","native fallback"); }
    try { this.#calendarEvents.apply(watch.of("ha-full-calendar"),env.values); }
    catch { this.runtime.report("Calendar","native fallback"); }
    const charts = this.#charts.apply(watch.of("ha-chart-base"), env.values);
    this.runtime.report("Charts", !chartRequested(env.values) ? "inactive" : charts.count ? "active" : charts.fallback ? "native fallback" : "target absent");
    if (gaugesAvailable) {
      const gauges = this.#gauges.apply(watch.of("ha-gauge"), env.values, this.runtime.hass??env.hass);
      this.runtime.report("Gauges", !gaugeRequested(env.values) ? "inactive" : gauges.count ? "active" : gauges.fallback ? "native fallback" : "target absent");
    }
    const enabled = Object.values(flags).some(Boolean);
    if (!enabled && this.#cssEnabled) this.#styles.prune();
    if (enabled) {
      // Clock and action rules depend on the breakpoint. HA can reuse the
      // same toolbar across a resize without marking its shadow root dirty.
      const mobile = mobileLayout();
      const refresh = this.#themeVersion !== this.#styleVersion || mobile !== this.#styledMobile;
      const roots = refresh ? watch.roots.keys() : watch.dirty;
      for (const root of roots) {
        try { this.#styles.apply(root, rulesFor(root, env.values, flags)); }
        catch { this.runtime.report("Styles", "error"); }
      }
      this.#styleVersion = this.#themeVersion;
      this.#styledMobile = mobile;
      this.#styles.prune(watch.roots);
    }
    this.#cssEnabled = enabled;
    this.#recordsPeriod.apply(new Set([...watch.of("ha-panel-history"),...watch.of("ha-panel-logbook")]),env.values);
    this.#activityFade.apply(watch.of("ha-logbook-renderer"), env.values, env.route.path === "logbook");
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
    const energy=[...roots].find(e=>!!acrossShadow(e,"ha-panel-energy")&&!e.hasAttribute("embedded"));
    if (energy && flags.dashboard) this.#energyControls.apply(energy,env.values,env.hass,"energy");
    this.#energyControls.prune(energy && flags.dashboard ? new Set([energy]) : undefined);

    try {
      const attached = !!flags.floatingSidebar && !flags.detachedHeader;
      const hosts = attached ? [...nativeHeaderHosts, "hui-root"].flatMap(tag => [...watch.of(tag)]) : [];
      this.#nativeHeaderBand.apply(main, hosts, attached);
    } catch { this.#nativeHeaderBand.clear(); this.runtime.report("Styles", "error"); }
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
      this.runtime.report("Dashboard", !flags.dashboard ? "inactive" : mounted ? "active" : "target absent");
    } catch {
      if (dashboard) this.#dashboards.remove(dashboard);
      this.runtime.report("Dashboard", "error");
    }
    this.#headerClock.apply(watch, main, this.runtime.hass ?? env.hass, env.values);
    this.#presence("Cards", !!flags.cards, !!watch.of("ha-card").size);
    const sidebars = watch.of("ha-sidebar");
    const title = env.values["sidebar.title"];
    const titled = this.#sidebarTitle.apply(sidebars, typeof title === "string" ? title : undefined);
    this.#presence("Sidebar", !!flags.sidebar || !!flags.floatingSidebar || !!flags.sidebarSide || typeof title === "string",
      (flags.sidebar || flags.floatingSidebar || flags.sidebarSide) && !!sidebars.size || titled);
    this.#presence("Controls", !!flags.controls, controls.some((tag) => watch.of(tag).size));
    this.#presence("Fields", !!flags.fields, fields.some((tag) => watch.of(tag).size));
    this.#presence("Tabs", Object.keys(env.values).some((key) => key.startsWith("tabs.")), !!dashboard?.shadowRoot?.querySelector(".toolbar ha-tab-group"));
    this.#presence("Background", Object.keys(env.values).some((key) => key.startsWith("background.")), !!dashboard?.shadowRoot?.querySelector("hui-view-background") || !!main?.shadowRoot?.querySelector("partial-panel-resolver"));
    this.#presence("Floating frame", !!flags.frame, !!dashboard?.shadowRoot?.querySelector("hui-view-container"));
    this.#presence("Dialog blur", !!flags.dialog, !!watch.of("ha-dialog").size);
    this.#dialogScrims.apply(watch.of("wa-dialog"), !!flags.dialog, typeof env.values["dialog.surfaceBlur"] === "string");
    this.#presence("Native activity", env.values["native.activity"] === true, !!watch.of("ha-panel-logbook").size);
    this.#presence("Native history", env.values["native.history"] === true, !!watch.of("ha-panel-history").size);
    this.#presence("To-do lists", env.values["native.todo"] === true, !!watch.of("ha-panel-todo").size);
    this.#presence("Calendar", env.values["native.calendar"] === true, !!watch.of("ha-panel-calendar").size);
    try { this.#runIcons(env, watch); } catch { this.runtime.report("Icons", "error"); }
    try { this.#runSaver(env, dashboard); } catch { this.runtime.report("Screensaver", "error"); }
  }

  #presence(feature: string, requested: boolean, present: boolean): void {
    this.runtime.report(feature, !requested ? "inactive" : present ? "active" : "target absent");
  }

  #runIcons(env: Environment, watch: ShadowWatch): void {
    const { values, route } = env;
    let matches = 0;
    const active = new Set<ShadowRoot>();
    const sidebar = values["icons.sidebar"] as PreferenceMap | undefined;
    const settings = values["icons.settings"] as PreferenceMap | undefined;
    for (const [tag, entries] of [["ha-sidebar", sidebar], ["ha-config-navigation-list", route.settings ? settings : undefined]] as const) {
      const names = values[tag==="ha-sidebar"?"names.sidebar":"names.settings"] as PreferenceMap | undefined;
      if ((!entries && !names) || (tag==="ha-config-navigation-list" && !route.settings)) continue;
      for (const target of watch.of(tag)) {
        if (!target.shadowRoot) continue;
        active.add(target.shadowRoot);
        matches += this.#icons.apply(target.shadowRoot, entries ?? {});
        matches += this.#labels.apply(target.shadowRoot, names ?? {});
      }
    }
    this.#icons.prune(active);
    this.#labels.prune(active);
    this.runtime.report("Icons", !settings && !sidebar && !values["names.sidebar"] && !values["names.settings"] ? "inactive" : matches ? "active" : "target absent");
  }

  #runSaver(env: Environment, dashboard?: HTMLElement): void {
    const label = "Screensaver";
    const requested = typeof env.values["screensaver.delay"]==="number";
    if (requested && !this.#saverLibrary && !this.#pending.has(label) && !this.#unavailable.has(label)) {
      this.#load(label, import("../screensaver/controller"), lib=>{this.#saverLibrary=lib;});
    }
    if(requested&&this.#saverLibrary&&!this.#saver)this.#saver=new this.#saverLibrary.ScreenSaverController(this.#defer);
    this.#saver?.apply(env,dashboard);
    this.runtime.report(label,this.#unavailable.has(label)&&requested?"error":this.#saver?.status??(requested?"target absent":"inactive"));
  }

  #clear(): void {
    this.#calendarHeader.clear();
    this.#calendarMonth.clear();
    this.#calendarEvents.apply(new Set(),{});
    this.#charts.clear();
    this.#gauges.clear();
    this.#recordsPeriod.clear();
    this.#activityFade.clear();
    this.#customPanelLayouts.clear();
    for (const [popover, distance] of this.#pickerOffsets) popover.distance = distance;
    this.#pickerOffsets.clear();
    cancelAnimationFrame(this.#scheduled);
    this.#scheduled = 0;
    reduced.removeEventListener("change", this.#defer);
    window.removeEventListener("resize", this.#defer);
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
    this.#energyControls.prune();
    this.#icons.prune(new Set());
    this.#labels.prune(new Set());
    this.#sidebarTitle.apply(new Set(), undefined);
    this.#drawerPosition.apply(new Set(), {});
    this.#headerClock.clear();
    this.#profileModes.clear();
    this.#settingsAlerts.clear();
    this.#saver?.dispose();
    this.#saver = undefined;
    for (const feature of this.runtime.diagnostics.keys()) this.runtime.report(feature, "inactive");
  }
}
