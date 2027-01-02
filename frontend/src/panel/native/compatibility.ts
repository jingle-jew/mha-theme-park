import type { ReactiveController, ReactiveControllerHost } from "lit";

export type NativeStatus = "native" | "loading" | "fallback";
export type NativeRegistry = Pick<CustomElementRegistry, "get"> & Partial<Pick<CustomElementRegistry, "whenDefined">>;
export type SelectorKind = "color_rgb" | "time" | "text" | "number" | "select" | "boolean" | "icon" | "entity" | "file";

// Probe public element contracts rather than parsing frontend version strings.
// These are the property contracts exercised by the official HA laboratory.
const contracts = {
  "ha-input": ["value", "type"],
  "ha-select": ["value", "options"],
  "ha-switch": ["checked"],
  "ha-checkbox": ["checked"],
  "ha-slider": ["value", "min", "max"],
  "ha-selector": ["selector", "value", "hass"],
  "ha-button": ["disabled"],
  "ha-card": [],
  "ha-settings-row": [],
  "ha-alert": [],
  "ha-expansion-panel": ["expanded"],
  "ha-dialog": ["open"],
  "ha-top-app-bar-fixed": ["narrow"],
  "ha-list-nav": ["ariaLabel"],
  "ha-list-item-button": ["headline", "supportingText", "href"],
  "ha-icon-button": ["label"],
} as const;
export type NativeTag = keyof typeof contracts;

export function supportsNative(registry: NativeRegistry, tag: NativeTag): boolean {
  const ctor = registry.get(tag);
  if (!ctor) return false;
  const properties = (ctor as unknown as { elementProperties?: Map<PropertyKey, unknown> }).elementProperties;
  return contracts[tag].every(key => key in ctor.prototype || properties?.has(key));
}

/**
 * A render-session capability controller. Missing/incompatible eager controls
 * fall back without waiting. A native selector may register its implementation
 * asynchronously; monitor that registration with one bounded, cancellable poll.
 * Once an input fallback is shown, keep it stable until the next connection so a late
 * definition cannot replace an input that the user is editing.
 */
export class NativeCompatibility implements ReactiveController {
  private readonly status = new Map<string, NativeStatus>();
  private readonly deadlines = new Map<string, number>();
  private timer?: ReturnType<typeof setTimeout>;
  private connected = false;

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly registry: NativeRegistry = customElements,
    private readonly timeout = 5000,
  ) { host.addController(this); }

  hostConnected() {
    this.connected = true;
    this.status.clear();
    this.deadlines.clear();
  }

  hostDisconnected() {
    this.connected = false;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.deadlines.clear();
    this.status.clear();
  }

  available(tag: NativeTag): boolean {
    if (!this.status.has(tag)) {
      const available = supportsNative(this.registry, tag);
      this.status.set(tag, available ? "native" : "fallback");
      // The fixed app bar can arrive after a direct panel load. Do not retain
      // a disconnected editor if this HA build never registers the element.
      if (!available && tag === "ha-top-app-bar-fixed" && !this.registry.get(tag)) {
        const owner = new WeakRef(this);
        this.registry.whenDefined?.(tag).then(() => {
          const ui = owner.deref();
          if (!ui?.connected || ui.status.get(tag) !== "fallback" || !supportsNative(ui.registry, tag)) return;
          ui.status.set(tag, "native");
          ui.host.requestUpdate();
        });
      }
    }
    return this.status.get(tag) === "native";
  }

  selector(kind: SelectorKind): NativeStatus {
    const tag = `ha-selector-${kind}`;
    if (!this.available("ha-selector")) {
      this.status.set(tag, "fallback");
      return "fallback";
    }
    const previous = this.status.get(tag);
    if (previous) return previous;
    if (this.registry.get(tag)) {
      this.status.set(tag, "native");
      return "native";
    }
    this.status.set(tag, "loading");
    this.deadlines.set(tag, Date.now() + this.timeout);
    this.schedule();
    return "loading";
  }

  snapshot(): Readonly<Record<string, NativeStatus>> {
    return Object.fromEntries(this.status);
  }

  private schedule() {
    if (!this.connected || this.timer !== undefined || !this.deadlines.size) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      let changed = false;
      for (const [tag, deadline] of this.deadlines) {
        const next = this.registry.get(tag) ? "native" : Date.now() >= deadline ? "fallback" : undefined;
        if (!next) continue;
        this.status.set(tag, next);
        this.deadlines.delete(tag);
        changed = true;
      }
      if (changed) this.host.requestUpdate();
      this.schedule();
    }, Math.min(50, Math.max(1, this.timeout)));
  }
}
