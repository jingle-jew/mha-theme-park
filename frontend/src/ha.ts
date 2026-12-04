export type Unsubscribe = () => void | Promise<void>;
export type Message = { type: string; [key: string]: unknown };

export interface Connection {
  connected: boolean;
  addEventListener(type: "ready" | "disconnected", callback: () => void): void;
  removeEventListener(type: "ready" | "disconnected", callback: () => void): void;
  subscribeMessage<T>(callback: (data: T) => void, message: Message, options?: { resubscribe?: boolean }): Promise<Unsubscribe>;
}

export interface HassState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface HassPanel {
  component_name: string;
  title?: string;
  url_path: string;
}

export interface Hass {
  user?: { id: string; name: string; is_admin: boolean };
  connection: Connection;
  callWS<T>(message: Message): Promise<T>;
  panels?: Record<string, HassPanel>;
  userData?: { default_panel?: string | null };
  systemData?: { default_panel?: string | null };
  states: Record<string, HassState>;
  themes?: { darkMode?: boolean; theme?: string };
  config?: { version?: string; safe_mode?: boolean; recovery_mode?: boolean; time_zone?: string; components?: string[] };
  localize?: (key: string) => string;
  language?: string;
}

export interface HassElement extends HTMLElement { hass?: Hass; updateComplete?: Promise<boolean> }
export const host = (): HassElement | null => document.querySelector("home-assistant");
export const currentHass = (): Hass | undefined => host()?.hass;

export interface Route {
  path: string;
  dashboard?: string;
  settings: boolean;
  panel: boolean;
}

export function isDashboard(panel: HassPanel | undefined): boolean {
  return panel?.component_name === "lovelace" || panel?.component_name === "home";
}

export function route(hass: Hass | undefined, pathname = location.pathname): Route {
  const path = pathname.split("/")[1] || "";
  return {
    path,
    dashboard: hass?.panels && Object.hasOwn(hass.panels, path) && isDashboard(hass.panels[path]) ? path : undefined,
    settings: path === "config",
    panel: path === "mha-theme-park",
  };
}

export function navigate(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//")) return;
  history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

export function stopSubscription(unsubscribe: Unsubscribe | undefined): void {
  if (unsubscribe) void Promise.resolve().then(() => unsubscribe()).catch(() => undefined);
}

export function showEntity(element: HTMLElement, entityId: string): void {
  element.dispatchEvent(new CustomEvent("hass-more-info", {
    bubbles: true, composed: true, detail: { entityId },
  }));
}

interface EntityDelta {
  a?: Record<string, { s: string }>;
  c?: Record<string, { "+"?: { s?: string } }>;
  r?: string[];
}

/** Observe one authorized entity using the same filtered state feed as HA. */
export function watchEntityState(hass: Hass, entityId: string, changed: (state: string | undefined, previous: string | undefined) => void): Promise<Unsubscribe> {
  let state: string | undefined;
  return hass.connection.subscribeMessage<EntityDelta>((delta) => {
    const added = delta.a?.[entityId];
    const updated = delta.c?.[entityId]?.["+"]?.s;
    const next = delta.r?.includes(entityId) ? undefined : added?.s ?? updated ?? state;
    if (next !== state) {
      const previous = state;
      state = next;
      changed(next, previous);
    }
  }, { type: "subscribe_entities", entity_ids: [entityId] }, { resubscribe: false });
}
