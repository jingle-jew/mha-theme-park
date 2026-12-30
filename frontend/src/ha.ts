export type Unsubscribe = () => void | Promise<void>;
export type Message = { type: string; [key: string]: unknown };

export interface Connection {
  connected: boolean;
  addEventListener(type: "ready" | "disconnected", callback: () => void): void;
  removeEventListener(type: "ready" | "disconnected", callback: () => void): void;
  subscribeMessage<T>(callback: (data: T) => void, message: Message, options?: { resubscribe?: boolean }): Promise<Unsubscribe>;
  subscribeEvents?<T>(callback:(data:T)=>void,eventType:string):Promise<Unsubscribe>;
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
  callService?(domain:string,service:string,data:Record<string,unknown>):Promise<unknown>;
  loadBackendTranslation?(category:string,integrations:string[]):Promise<unknown>;
  entities?:Record<string,{hidden?:boolean|string|null}>;
  fetchWithAuth?(path: string, init?: RequestInit): Promise<Response>;
  panels?: Record<string, HassPanel>;
  kioskMode?: boolean;
  userData?: { default_panel?: string | null; apps_info_dismissed?: boolean };
  systemData?: { default_panel?: string | null };
  states: Record<string, HassState>;
  themes?: { darkMode?: boolean; theme?: string };
  config?: { version?: string; safe_mode?: boolean; recovery_mode?: boolean; time_zone?: string; components?: string[] };
  localize?: (key: string) => string;
  language?: string;
  locale?: { language?: string; time_zone?: string; time_format?: "language" | "system" | "12" | "24" };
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
    dashboard: hass?.panels && Object.hasOwn(hass.panels, path) && (isDashboard(hass.panels[path]) || hass.panels[path]?.component_name === "energy") ? path : undefined,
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
