import { sameValue } from "./draft";
import { currentHass, navigate, route, type Hass, type Route } from "./ha";
import { getDocument, emptySnapshot, PreferenceClient, type PreferenceDocument, type DocumentKey, readDevice, replaceDocument, resolve, saveDevice, type Snapshot, deviceKey } from "./preferences";
import { type Mode, type Values } from "./registry";
import { ThemeTokens } from "./adapters/tokens";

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
  #client?: PreferenceClient;
  #hass?: Hass;
  #preview?: PreferenceDocument;
  #device?: PreferenceDocument;
  #previewRoute?: string;
  #previewReturn?: string;
  #previewButton?: HTMLButtonElement;
  #frame = 0;
  #lastRoute?: Route;
  #theme = "";
  #detach?: () => void;
  #connectionEpoch = 0;

  constructor() {
    super();
    new MutationObserver(this.schedule).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    for (const event of ["location-changed", "popstate", "connection-status"]) window.addEventListener(event, this.schedule);
    media.addEventListener("change", this.schedule);
    window.addEventListener("storage", (event) => {
      const user = this.#hass?.user?.id;
      if (user && (event.key === deviceKey(user) || event.key === null)) {
        this.#device = readDevice(user);
        this.schedule();
        this.changed();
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
  get documents(): PreferenceDocument[] { return this.#device ? [...this.snapshot.documents, this.#device] : this.snapshot.documents; }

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
      this.#preview = undefined;
      this.#device = readDevice(hass.user.id);
      const connected = () => void this.#connect(hass);
      const disconnected = () => {
        this.#connectionEpoch++;
        this.#client?.dispose();
        this.#client = undefined;
        this.#receive(emptySnapshot, false);
      };
      hass.connection.addEventListener("ready", connected);
      hass.connection.addEventListener("disconnected", disconnected);
      this.#detach = () => {
        hass.connection.removeEventListener("ready", connected);
        hass.connection.removeEventListener("disconnected", disconnected);
      };
      connected();
    } else if (!this.#client && hass.connection.connected && route(hass).panel) {
      void this.#connect(hass);
    }
    this.schedule();
  }

  async #connect(hass: Hass): Promise<void> {
    const epoch = ++this.#connectionEpoch;
    this.#client?.dispose();
    const client = new PreferenceClient(hass);
    this.#client = client;
    this.failed = false;
    this.#receive(emptySnapshot, false);
    try {
      await client.subscribe((snapshot) => {
        if (epoch !== this.#connectionEpoch) return;
        if (snapshot.available === false) {
          this.#connectionEpoch++;
          client.dispose();
          this.#client = undefined;
          this.#receive(emptySnapshot, false);
          return;
        }
        this.#receive(snapshot, true);
      });
    } catch {
      if (epoch === this.#connectionEpoch) {
        this.failed = true;
        this.changed();
      }
    } finally {
      if (epoch !== this.#connectionEpoch) client.dispose();
    }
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
    const activeRoute = route(hass);
    const mode = this.mode;
    const theme = `${mode}:${hass?.themes?.theme ?? ""}:${document.documentElement.getAttribute("style") ?? ""}`;
    let values: Values = {};
    if (this.frontendEnabled) {
      const docs = this.#preview && activeRoute.path === this.#previewRoute ? replaceDocument(this.documents, this.#preview) : this.documents;
      values = resolve(docs, activeRoute.dashboard, mode);
    }
    if (this.#preview && this.#lastRoute?.path === this.#previewRoute && activeRoute.path !== this.#previewRoute) {
      this.#preview = undefined;
      this.#previewRoute = undefined;
      this.#previewReturn = undefined;
    }
    this.#paintPreviewButton(activeRoute.path);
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
    if (this.#previewButton) return;
    const button = document.createElement("button");
    button.dataset.mhaOwned = "";
    button.type = "button";
    button.textContent = "Terminer l’essai MHA";
    button.style.cssText = "position:fixed;z-index:8;inset-inline-start:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));padding:12px;background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:8px;cursor:pointer;font:inherit;";
    button.onclick = () => {
      const target = this.#previewReturn ?? "/mha-theme-park";
      this.setPreview();
      navigate(target);
    };
    document.body.append(button);
    this.#previewButton = button;
  }

  async save(document: PreferenceDocument): Promise<void> {
    if (document.owner === "device" && this.#hass?.user) {
      const user = this.#hass.user.id;
      const persisted = await saveDevice(user, document);
      if (user === this.#hass?.user?.id) {
        this.#device = persisted;
        this.#receive(this.snapshot, this.loaded);
      }
    } else if (this.#client) {
      const client = this.#client;
      const data = await client.save(document);
      if (client === this.#client) this.#receive(data, true);
    } else {
      throw Error("MHA Theme Park is offline");
    }
  }

  async conflictRefresh(key: DocumentKey): Promise<PreferenceDocument> {
    if (key.owner === "device" && this.#hass?.user) this.#device = readDevice(this.#hass.user.id);
    else if (this.#client) this.#receive(await this.#client.load(), true);
    return getDocument(this.documents, key);
  }

  async resetAll(owner: "shared" | "personal" | "device"): Promise<void> {
    if (owner === "device") {
      const existing = getDocument(this.documents, { owner, dashboard: "" });
      await this.save({ ...existing, entries: {} });
      return;
    }
    if (!this.#client) throw Error("MHA Theme Park is offline");
    const client = this.#client;
    const data = await client.resetAll(owner, this.documents);
    if (client === this.#client) this.#receive(data, true);
  }

  async setGlobal(enabled: boolean): Promise<void> {
    if (!this.#client) throw Error("MHA Theme Park is offline");
    const client = this.#client;
    const data = await client.enable(this.snapshot.controlRevision, enabled);
    if (client === this.#client) this.#receive(data, true);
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
