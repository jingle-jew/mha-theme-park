import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

export const sidebarRadius = "var(--sidebar-border-radius,var(--ha-card-border-radius,var(--ha-border-radius-lg,12px)))";
export const sidebarBorder = "var(--ha-card-border-color,var(--divider-color,transparent))";
export const sidebarShadow = "var(--ha-card-box-shadow,var(--ha-box-shadow-l,none))";
export function floatingSidebarRules(root: ShadowRoot, values: Values, shadow = sidebarShadow): string {
  switch (root.host.localName) {
    case "home-assistant-main":
      if (!root.querySelector("ha-drawer > ha-sidebar")) return "";
      return `
        :host {
          --mha-sidebar-gap: 8px;
          --mha-sidebar-radius: ${values["sidebar.radius"] ?? sidebarRadius};
          --mha-sidebar-border-width: ${values["sidebar.floatingBorderWidth"] ?? "1px"};
          --mha-sidebar-border: ${values["sidebar.floatingBorder"] ?? sidebarBorder};
          --mha-sidebar-shadow: ${shadow};
        }
        :host(:not([modal])) {
          --ha-sidebar-width: calc(56px + var(--safe-area-inset-left, 0px) + 2 * var(--mha-sidebar-gap));
        }
        :host([expanded]:not([modal])) {
          --ha-sidebar-width: calc(var(--ha-sidebar-expanded-width, 256px) + var(--safe-area-inset-left, 0px) + 2 * var(--mha-sidebar-gap));
        }`;
    case "ha-drawer":
      if (!acrossShadow(root.host, "home-assistant-main")) return "";
      return `
        .sidebar-shell:has(slot) {
          padding: max(var(--mha-sidebar-gap), calc(var(--safe-area-inset-top, 0px) - var(--mha-frame-top, 0px)))
            var(--mha-sidebar-gap)
            max(var(--mha-sidebar-gap), calc(var(--safe-area-inset-bottom, 0px) - var(--mha-frame-bottom, 0px)));
          border-inline-end: 0;
          pointer-events: none;
        }
        :host([type="modal"]) wa-drawer {
          --mha-sidebar-drawer-top: max(var(--mha-sidebar-gap), var(--safe-area-inset-top, 0px));
          --mha-sidebar-drawer-bottom: max(var(--mha-sidebar-gap), var(--safe-area-inset-bottom, 0px));
          --mha-sidebar-drawer-start: max(var(--mha-sidebar-gap), var(--safe-area-inset-left, 0px));
          --mha-sidebar-drawer-end: max(var(--mha-sidebar-gap), var(--safe-area-inset-right, 0px));
          --size: min(var(--ha-sidebar-width, 256px), calc(100vw - var(--mha-sidebar-drawer-start) - var(--mha-sidebar-drawer-end)));
        }
        :host([type="modal"][direction="rtl"]) wa-drawer {
          --mha-sidebar-drawer-start: max(var(--mha-sidebar-gap), var(--safe-area-inset-right, 0px));
          --mha-sidebar-drawer-end: max(var(--mha-sidebar-gap), var(--safe-area-inset-left, 0px));
        }
        :host([type="modal"]) wa-drawer::part(dialog) {
          inset-block-start: var(--mha-sidebar-drawer-top);
          inset-inline-start: var(--mha-sidebar-drawer-start);
          height: calc(100% - var(--mha-sidebar-drawer-top) - var(--mha-sidebar-drawer-bottom));
          border-radius: var(--mha-sidebar-radius);
          background: transparent;
          box-shadow: var(--mha-sidebar-shadow);
          overflow: hidden;
        }`;
    case "ha-sidebar":
      if (!acrossShadow(root.host, "home-assistant-main")) return "";
      return `
        :host {
          --safe-area-inset-top: 0px;
          --safe-area-inset-bottom: 0px;
          border-radius: var(--mha-sidebar-radius) !important;
          outline: var(--mha-sidebar-border-width) solid var(--mha-sidebar-border);
          outline-offset: calc(-1 * var(--mha-sidebar-border-width));
          pointer-events: auto;
        }
        :host(:not([narrow])) { box-shadow: var(--mha-sidebar-shadow); }
        :host([narrow]) { --safe-area-inset-left: 0px; }`;
    default:
      return "";
  }
}

type NativeSidebar = HTMLElement & { sidebarTitle?: string };

function titleText(sidebar: NativeSidebar): Text | undefined {
  const heading = sidebar.shadowRoot?.querySelector(".menu > .title");
  if (!heading || heading.childElementCount) return;
  const text = [...heading.childNodes].filter((node): node is Text => node instanceof Text);
  return text.length === 1 ? text[0] : undefined;
}

export class SidebarTitle {
  #overrides = new Map<NativeSidebar, { original: string; applied: string }>();

  apply(sidebars: ReadonlySet<NativeSidebar>, title: string | undefined): boolean {
    for (const [sidebar, { original, applied }] of this.#overrides) {
      if (title !== undefined && sidebars.has(sidebar)) continue;
      if (sidebar.sidebarTitle === applied) {
        sidebar.sidebarTitle = original;
        const text = titleText(sidebar);
        if (text?.data === applied) text.data = original;
      }
      this.#overrides.delete(sidebar);
    }
    if (title === undefined) return false;
    let present = false;
    for (const sidebar of sidebars) {
      const text = titleText(sidebar);
      if (typeof sidebar.sidebarTitle !== "string" || !text) continue;
      const previous = this.#overrides.get(sidebar);
      const original = previous && sidebar.sidebarTitle === previous.applied ? previous.original : sidebar.sidebarTitle;
      this.#overrides.set(sidebar, { original, applied: title });
      if (sidebar.sidebarTitle !== title) sidebar.sidebarTitle = title;
      // HA can skip rendering when only sidebarTitle changes. Keep Lit's part markers intact.
      if (text.data !== title) text.data = title;
      present = true;
    }
    return present;
  }
}
