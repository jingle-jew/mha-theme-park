import type { Hass } from "../ha";

export interface IconTarget { key: string; title: string }
type Router = HTMLElement & { routerOptions?: { routes?: Record<string, { load?(): Promise<unknown> }> } };
type Page = { path: string; name?: string; translationKey?: string };
type ConfigHass = Hass & {
  auth?: { external?: { config?: { hasSettingsScreen?: boolean } } };
  loadFragmentTranslation?(fragment: string): Promise<unknown>;
};

function shell(editor: HTMLElement) {
  let node: Node = editor;
  while (node.getRootNode() instanceof ShadowRoot) {
    node = (node.getRootNode() as ShadowRoot).host;
    if (node instanceof HTMLElement && node.localName === "home-assistant-main") return node.shadowRoot;
  }
}

export function sidebarReorderAction(editor: HTMLElement): (() => void) | undefined {
  const header = shell(editor)?.querySelector("ha-sidebar")?.shadowRoot?.querySelector(".menu");
  if (!header) return undefined;
  // Delegate the same hold action as the native sidebar header.
  return () => {
    header.dispatchEvent(new CustomEvent("action", {
      detail: { action: "hold" }, bubbles: true, composed: true,
    }));
  };
}

export function sidebarTargets(editor: HTMLElement): IconTarget[] {
  const root = shell(editor)?.querySelector("ha-sidebar")?.shadowRoot;
  const targets = new Map<string,string>();
  for (const row of root?.querySelectorAll<HTMLElement & {href?:string}>("ha-list-item-button") ?? []) {
    const path = row.href?.split(/[?#]/)[0];
    const title = labels.get(row)?.original.trim() || row.querySelector('[slot="headline"]')?.textContent?.trim();
    if (path?.startsWith("/") && title && row.querySelector(':is(ha-icon,ha-svg-icon)[slot="start"]'))
      targets.set(path.slice(1), title);
  }
  return Array.from(targets, ([key,title]) => ({key,title}));
}

// Load HA's navigation definitions without mounting a second panel or navigating away.
export async function settingsTargets(editor: HTMLElement, hass: ConfigHass): Promise<IconTarget[]> {
  const resolver = shell(editor)?.querySelector<Router & {hass?: Hass}>("partial-panel-resolver");
  if (!resolver) return [];
  await Promise.all([resolver.routerOptions?.routes?.config?.load?.(), hass.loadFragmentTranslation?.("config")]);
  const config = document.createElement("ha-panel-config") as Router;
  await config.routerOptions?.routes?.dashboard?.load?.();
  const dashboard = document.createElement("ha-config-dashboard") as HTMLElement & {
    hass: Hass;
    _pages?(cloud: undefined, hasCloud: boolean, external: boolean, dismissed: boolean, supervisor: boolean): Page[][];
  };
  dashboard.hass = hass;
  const nav = document.createElement("ha-config-navigation") as HTMLElement & {
    _filterNavigationPages?(hass:Hass, pages:Page[], bluetooth:boolean): Page[];
  };
  const components = hass.config?.components ?? [];
  const pages = dashboard._pages?.(undefined, components.includes("cloud"),
    !!hass.auth?.external?.config?.hasSettingsScreen, !!hass.userData?.apps_info_dismissed,
    components.includes("hassio")) ?? [];
  const visible = nav._filterNavigationPages?.(hass, pages.flat(), false) ?? [];
  const current = resolver.hass ?? hass;
  return visible.flatMap(page => {
    const title = page.name || current.localize?.(`ui.panel.config.dashboard.${page.translationKey}.main`);
    return title && page.path?.startsWith("/") ? [{key: page.path.slice(1).split(/[?#]/)[0]!, title}] : [];
  });
}

type Headline = HTMLElement & { headline?: string; href?: string };
type Label = { target: Text | Headline; original: string; applied: string };
const labels = new WeakMap<HTMLElement, Label>();

function readLabel(target: Text | Headline) {
  return target instanceof Text ? target.data : target.headline;
}

function writeLabel(target: Text | Headline, value: string) {
  if (target instanceof Text) target.data = value;
  else target.headline = value;
}

export class MenuLabels {
  #active = new Set<HTMLElement>();

  apply(scope: ShadowRoot, names: Record<string,string>): number {
    let matches = 0;
    for (const row of scope.querySelectorAll<Headline>("ha-list-item-button")) {
      const key = row.href?.split(/[?#]/)[0]?.slice(1);
      const name = key && Object.hasOwn(names,key) ? names[key] : undefined;
      const target = Array.from(row.querySelector('[slot="headline"]')?.childNodes ?? [])
        .find((node): node is Text => node instanceof Text && !!node.data.trim()) ?? row;
      const previous = labels.get(row);
      if (previous && (!name || previous.target !== target)) this.#restore(row);
      const current = readLabel(target);
      if (!name || !current) continue;
      if (!previous || previous.target !== target || previous.applied !== current || name !== current) {
        const original = previous?.target === target && previous.applied === current ? previous.original : current;
        labels.set(row,{target,original,applied:name});
        this.#active.add(row);
        if (name !== current) writeLabel(target,name);
      }
      matches++;
    }
    return matches;
  }

  #restore(row: HTMLElement) {
    const previous = labels.get(row);
    if (previous && readLabel(previous.target) === previous.applied) writeLabel(previous.target, previous.original);
    labels.delete(row);
    this.#active.delete(row);
  }

  prune(roots: ReadonlySet<ShadowRoot>) {
    for (const row of this.#active) {
      const root = row.getRootNode();
      if (!(root instanceof ShadowRoot) || !roots.has(root)) this.#restore(row);
    }
  }
}
