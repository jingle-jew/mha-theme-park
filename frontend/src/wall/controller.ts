import { inEdit, subview } from "../adapters/dashboard";
import { ShadowStyles } from "../adapters/shadow";
import { currentHass, navigate, stopSubscription, watchEntityState, type Unsubscribe } from "../ha";
import type { Environment } from "../runtime";
import { makeBackground } from "../registry";
import { localScheme, wallMode } from "./daylight";
import { ScreenSaver } from "./saver";

const media = matchMedia("(prefers-color-scheme: dark)");
const pauseKey = "mha-theme-park:wall-pause";

function readPause(): number {
  try { return Number(sessionStorage.getItem(pauseKey)) || 0; } catch { return 0; }
}

export function clearWallPause(): void {
  try { sessionStorage.removeItem(pauseKey); } catch { /* Storage can be disabled. */ }
  window.dispatchEvent(new Event("mha-wall-resume"));
}

interface WallTargets {
  main?: HTMLElement;
  drawer?: HTMLElement;
  dashboard?: HTMLElement;
}

export class WallController {
  readonly saver = new ScreenSaver();
  #styles = new ShadowStyles();
  #active = false;
  #controls?: HTMLElement;
  #veil?: HTMLElement;
  #idle?: number;
  #modeTimer?: number;
  #pauseUntil = readPause();
  #pauseTimer?: number;
  #sensor?: Unsubscribe;
  #sensorId?: string;
  #sun?: Unsubscribe;
  #sunPending = false;
  #sunState?: string;
  #connectionGeneration = 0;
  #abort?: AbortController;
  #lock?: WakeLockSentinel;
  #lockPending = false;
  #wakeGeneration = 0;
  #env?: Environment;
  #targets: WallTargets = {};
  #lastActivity = 0;
  #idleDelay = 0;
  #wakeFailed = false;
  #sensorFailed = false;

  constructor(private changed: () => void) {
    const remaining = this.#pauseUntil - Date.now();
    if (Number.isFinite(remaining) && remaining > 0) {
      this.#pauseTimer = window.setTimeout(() => this.resume(), remaining);
    }
  }

  get status(): "actif" | "repli natif" | "inactif" {
    return this.#active ? this.#wakeFailed || this.#sensorFailed ? "repli natif" : "actif" : "inactif";
  }

  apply(env: Environment, targets: WallTargets): void {
    this.#env = env;
    this.#targets = targets;
    const { values, route } = env;
    const selected = values["wall.dashboards"];
    const allowed = Array.isArray(selected) ? !!route.dashboard && selected.includes(route.dashboard) : !!route.dashboard;
    const active = values["wall.enabled"] === true && allowed && !!targets.dashboard &&
      !inEdit(targets.dashboard) && Date.now() >= this.#pauseUntil;
    if (!active) {
      this.#stop();
      return;
    }
    if (!this.#active) this.#start();
    this.#paint();
    if (values["wall.mode"] === "schedule" && this.#modeTimer === undefined) this.#modeTimer = window.setInterval(this.#paint, 15_000);
    else if (values["wall.mode"] !== "schedule") {
      clearInterval(this.#modeTimer);
      this.#modeTimer = undefined;
    }
    if (values["wall.saver"] !== true) {
      this.saver.close();
      clearTimeout(this.#idle);
      this.#idleDelay = 0;
    } else {
      const delay = Number(values["wall.saverDelay"] ?? 120) * 1000;
      if (delay !== this.#idleDelay) {
        this.#idleDelay = delay;
        this.#activity();
      }
    }
    this.#subscribe();
    if (values["wall.wakeLock"] === true) this.#holdScreen();
    else this.#releaseLock();
  }

  #start(): void {
    this.#active = true;
    this.#lastActivity = Date.now();
    this.#abort = new AbortController();
    const options = { signal: this.#abort.signal };
    for (const event of ["pointerdown", "keydown", "wheel"]) window.addEventListener(event, this.#activity, { ...options, passive: true });
    window.addEventListener("keydown", this.#exitOnEscape, options);
    document.addEventListener("visibilitychange", this.#visibility, options);
    media.addEventListener("change", this.#paint, options);
    this.#createControls();
  }

  #paint = (): void => {
    if (!this.#active || !this.#env) return;
    const { values, mode, hass } = this.#env;
    const { main, dashboard, drawer } = this.#targets;
    const sun = (currentHass() ?? hass).states["sun.sun"];
    const localMode = wallMode(values, mode, media.matches, sun && this.#sunState ? { ...sun, state: this.#sunState } : sun);
    const hidden = values["wall.full"] === true;
    const sidebar = hidden || values["wall.sidebar"] === true;
    const header = hidden || values["wall.header"] === true;
    const inSubview = !!dashboard && subview(dashboard);
    const back = values["wall.subview"] ?? "native";
    const roots = new Map<ShadowRoot, true>();
    const apply = (target: HTMLElement | undefined, rules: string) => {
      if (!target?.shadowRoot) return;
      roots.set(target.shadowRoot, true);
      this.#styles.apply(target.shadowRoot, rules);
    };
    apply(main, sidebar ? ":host{--ha-sidebar-width:0px!important;--ha-top-app-bar-width:100%!important} ha-sidebar{display:none!important}" : "");
    apply(drawer, sidebar ? ".sidebar-shell,wa-drawer{display:none!important}.layout{grid-template-columns:minmax(0,1fr)!important}" : "");
    const background = makeBackground(values["wall.backgroundKind"], values["wall.backgroundColor"], values["wall.backgroundEnd"], values["wall.backgroundImage"]);
    apply(dashboard, [
      localMode !== mode ? `:host{${localScheme(hass, values, localMode)}}` : "",
      header && (!inSubview || back !== "native") ? ".header{display:none!important}" : "",
      sidebar ? ".toolbar ha-menu-button{display:none!important}" : "",
      inSubview && back !== "native" ? ".toolbar ha-icon-button-arrow-prev{display:none!important}" : "",
      background ? `hui-view-background{--view-background:${background}!important;--view-background-opacity:1!important;background-size:cover!important;background-position:center!important}` : "",
    ].join("\n"));
    this.#styles.prune(roots);
    const customBack = this.#controls?.querySelector<HTMLButtonElement>("[data-mha-wall-back]");
    if (customBack) customBack.hidden = !inSubview || back !== "button";
    if (values["wall.dim"] === true && localMode === "dark") {
      if (!this.#veil) {
        this.#veil = document.createElement("div");
        this.#veil.dataset.mhaOwned = "";
        this.#veil.dataset.mhaNight = "";
        this.#veil.setAttribute("aria-hidden", "true");
        this.#veil.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:6;background:black;";
        document.body.append(this.#veil);
      }
      this.#veil.style.opacity = String(Number(values["wall.dimLevel"] ?? 30) / 100);
    } else {
      this.#veil?.remove();
      this.#veil = undefined;
    }
  };

  #createControls(): void {
    const controls = document.createElement("div");
    controls.dataset.mhaOwned = "";
    controls.dataset.mhaWallControls = "";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Commandes du mode mural");
    controls.style.cssText = "position:fixed;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right));z-index:7;display:flex;gap:6px";
    const button = (label: string, run: () => void) => {
      const node = document.createElement("button");
      node.type = "button";
      node.textContent = label;
      node.style.cssText = "min-height:44px;border:1px solid var(--divider-color);border-radius:8px;padding:6px 12px;background:var(--card-background-color,Canvas);color:var(--primary-text-color,CanvasText);font:inherit;cursor:pointer;";
      node.onclick = run;
      controls.append(node);
      return node;
    };
    button("Retour", () => {
      const target = this.#targets.dashboard?.shadowRoot
        ?.querySelector<HTMLElement & { href?: string }>(".toolbar ha-icon-button-arrow-prev");
      const anchor = target?.shadowRoot?.querySelector("ha-icon-button")?.shadowRoot
        ?.querySelector("ha-button")?.shadowRoot?.querySelector<HTMLAnchorElement>("a[href]");
      if (anchor) anchor.click();
      else if (target?.href?.startsWith("/") && !target.href.startsWith("//")) navigate(target.href);
      else if (this.#env?.route.dashboard) navigate(`/${this.#env.route.dashboard}`);
    }).dataset.mhaWallBack = "";
    button("Pause 15 min", () => this.pause(15 * 60 * 1000));
    button("Quitter le mode mural", () => {
      this.pause(Infinity);
      navigate("/mha-theme-park");
    });
    document.body.append(controls);
    this.#controls = controls;
  }

  pause(duration: number): void {
    this.#pauseUntil = Date.now() + duration;
    try { sessionStorage.setItem(pauseKey, String(this.#pauseUntil)); } catch { /* In-memory pause still works. */ }
    this.#stop();
    clearTimeout(this.#pauseTimer);
    if (Number.isFinite(duration)) this.#pauseTimer = window.setTimeout(() => this.resume(), duration);
    this.changed();
  }

  resume(): void {
    this.#pauseUntil = 0;
    clearTimeout(this.#pauseTimer);
    this.changed();
  }

  #exitOnEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented || this.saver.active) return;
    const target = event.composedPath().find((node) => node instanceof HTMLElement && node.matches("dialog,[role=dialog],ha-dialog,input,textarea,select"));
    if (!target) {
      event.preventDefault();
      this.pause(Infinity);
      navigate("/mha-theme-park");
    }
  };

  #activity = (): void => {
    if (!this.#active || this.saver.active) return;
    this.#lastActivity = Date.now();
    if (!this.#idleDelay || document.hidden) return;
    clearTimeout(this.#idle);
    this.#idle = window.setTimeout(this.#sleep, this.#idleDelay);
  };

  #sleep = (): void => {
    if (!this.#active || !this.#env || document.hidden || !this.#idleDelay ||
      Date.now() - this.#lastActivity < this.#idleDelay - 15) return;
    if (!this.saver.open(this.#env.values, this.#activity)) this.#sensorFailed = true;
    this.changed();
  };

  #visibility = (): void => {
    if (document.hidden) {
      this.#releaseLock();
      this.saver.close();
      clearTimeout(this.#idle);
    } else {
      this.#activity();
      this.#holdScreen();
      this.#paint();
    }
  };

  #holdScreen(): void {
    if (this.#env?.values["wall.wakeLock"] !== true || this.#lock || this.#lockPending || this.#wakeFailed || document.hidden) return;
    if (!navigator.wakeLock) {
      this.#wakeFailed = true;
      return;
    }
    const epoch = this.#wakeGeneration;
    this.#lockPending = true;
    void navigator.wakeLock.request("screen").then((lock) => {
      if (!this.#active || this.#wakeGeneration !== epoch) {
        void lock.release().catch(() => undefined);
        return;
      }
      this.#lock = lock;
      lock.addEventListener("release", () => { if (this.#lock === lock) this.#lock = undefined; }, { once: true });
    }).catch(() => { if (this.#wakeGeneration === epoch) this.#wakeFailed = true; })
      .finally(() => {
        this.#lockPending = false;
        this.changed();
      });
  }

  #releaseLock(): void {
    this.#wakeGeneration++;
    void this.#lock?.release().catch(() => undefined);
    this.#lock = undefined;
    this.#wakeFailed = false;
  }

  #subscribe(): void {
    if (!this.#env) return;
    const { hass, values } = this.#env;
    const requested = values["wall.saver"] === true ? values["wall.wakeSensor"] : undefined;
    const sensor = typeof requested === "string" && hass.states[requested] ? requested : undefined;
    const epoch = this.#connectionGeneration;
    if (!sensor) this.#sensorFailed = !!requested;
    if (sensor !== this.#sensorId) {
      this.#sensorId = sensor;
      stopSubscription(this.#sensor);
      this.#sensor = undefined;
      this.#sensorFailed = !!requested && !sensor;
      if (sensor) void watchEntityState(hass, sensor, (state, old) => {
        if (old === "off" && state === "on" && this.#active && this.saver.active && this.#sensorId === sensor) {
          this.saver.close();
          this.#activity();
        }
      }).then((stop) => {
        if (epoch === this.#connectionGeneration && this.#sensorId === sensor) this.#sensor = stop;
        else stopSubscription(stop);
      }).catch(() => {
        if (epoch === this.#connectionGeneration && this.#sensorId === sensor) {
          this.#sensorFailed = true;
          this.changed();
        }
      });
    }
    if (values["wall.mode"] !== "sun" || !hass.states["sun.sun"]) {
      stopSubscription(this.#sun);
      this.#sun = undefined;
      this.#sunState = undefined;
    } else if (!this.#sun && !this.#sunPending) {
      this.#sunPending = true;
      void watchEntityState(hass, "sun.sun", (value) => {
        this.#sunState = value;
        this.#paint();
      }).then((stop) => {
        if (epoch === this.#connectionGeneration && this.#env?.values["wall.mode"] === "sun") this.#sun = stop;
        else stopSubscription(stop);
      }).catch(() => undefined).finally(() => { this.#sunPending = false; });
    }
  }

  #stop(): void {
    if (!this.#active) return;
    this.#active = false;
    this.#abort?.abort();
    this.#releaseLock();
    this.#connectionGeneration++;
    this.#sensorId = undefined;
    this.#sensorFailed = false;
    this.#idleDelay = 0;
    stopSubscription(this.#sensor);
    stopSubscription(this.#sun);
    this.#sensor = this.#sun = undefined;
    this.saver.close();
    clearTimeout(this.#idle);
    clearInterval(this.#modeTimer);
    this.#modeTimer = undefined;
    this.#sunState = undefined;
    this.#styles.prune();
    this.#controls?.remove();
    this.#controls = undefined;
    this.#veil?.remove();
    this.#veil = undefined;
  }

  dispose(): void {
    this.#stop();
    clearTimeout(this.#pauseTimer);
  }
}
