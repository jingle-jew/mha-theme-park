import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { cardPaint } from "./shadows";
import { sidebarFloatingGap } from "./sidebar";

const excluded = "ha-dialog,ha-adaptive-dialog,ha-bottom-sheet,wa-dialog,hui-root,ha-card";

/** Scope to HA's full-page list layout, never to tables embedded elsewhere. */
export function nativeListLayout(element: Element): Element | null {
  if (acrossShadow(element, excluded)) return null;
  return acrossShadow(element, "hass-tabs-subpage-data-table");
}

export function nativeListRules(root: ShadowRoot, values: Values, surface: string): string {
  if (values["native.floatingLists"] !== true || !nativeListLayout(root.host)) return "";
  switch (root.host.localName) {
    case "hass-tabs-subpage-data-table":
      return `
        :host { background:transparent!important; min-height:0; height:calc(100dvh - var(--mha-frame-y,0px))!important; }
        :host > hass-tabs-subpage { height:100%; }
        :host > hass-tabs-subpage > ha-data-table { height:100%!important; min-height:0; flex:1 1 0; --ha-data-table-background:transparent; }
        .table-header, .narrow-header-row { background:transparent; }
        .pane { height:100%!important; display:flex!important; flex-direction:column; }
        .pane-content { height:auto; flex:1; min-height:0; overflow:auto; }
        hass-tabs-subpage > [data-mha-list-search] { flex:none; padding:var(--ha-space-3,12px); box-sizing:border-box; }
        .narrow-header-row[data-mha-list-tools] { min-width:0; width:100%; padding:0; }
        .narrow-header-row[data-mha-list-tools] .flex { display:none; }
      `;
    case "hass-tabs-subpage":
      return `
        :host { display:grid!important; grid-template-rows:auto minmax(0,1fr) auto; grid-template-columns:minmax(0,1fr); min-height:0; min-width:0; background:transparent!important; }
        :host .toolbar { position:relative!important; top:auto!important; min-width:0; }
        .toolbar-content { min-width:0; }
        :host .container {
          height:auto!important; min-height:0; min-width:0; box-sizing:border-box;
          margin:var(--mha-sidebar-gap,${sidebarFloatingGap});
          border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,12px));
          border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));
          background-color:${cardPaint}; box-shadow:var(--ha-card-box-shadow,none);
          backdrop-filter:var(--ha-card-backdrop-filter,none);
          -webkit-backdrop-filter:var(--ha-card-backdrop-filter,none);
          ${surface}
          overflow:clip;
        }
        :host .toolbar + .container:not(:has(> .pane)) { height:auto!important; }
        :host .container > .content {
          display:flex; flex-direction:column; min-width:0; min-height:0;
          height:100%!important; margin:0!important; padding-top:0!important;
          overflow:hidden; background:transparent;
        }
        .content > slot:not([name]) { display:contents; }
        :host #tabbar.bottom-bar { position:relative; bottom:auto; }
        .pane { min-height:0; }
      `;
    case "ha-data-table":
      return `
        .mdc-data-table { background:transparent; border:0!important; border-radius:0; box-shadow:none; backdrop-filter:none; }
        /* Moving HA's narrow header slot would otherwise reveal its desktop
           column-header fallback. The tools already occupy the page header. */
        :host([narrow][data-mha-list-tools-moved]) .mdc-data-table__header-row { display:none; }
        /* Keep row separators, hover/selection tints and sticky header geometry.
           Sticky group labels need an opaque backing as rows pass underneath. */
        .mdc-data-table__row:has(.group-header), .sticky-group-header {
          background-color:${cardPaint};
        }
      `;
    default: return "";
  }
}

/** Keep the original mobile search and toolbar nodes and their HA callbacks.
 * Search uses the default content slot; the complete tools row uses the native
 * header slot. Restore both placements when styling is disabled. */
export class NativeLists {
  #slots = new Map<HTMLElement, string>();
  #tools = new Map<HTMLElement, { parent: HTMLElement; next: ChildNode | null }>();

  apply(layouts: ReadonlySet<HTMLElement>, values: Values): void {
    const active = new Set<HTMLElement>();
    const tools = new Set<HTMLElement>();
    if (values["native.floatingLists"] === true) for (const layout of layouts) {
      if (!nativeListLayout(layout)) continue;
      const root = layout.shadowRoot;
      const search = root?.querySelector<HTMLElement>('hass-tabs-subpage > div[slot="header"]:has(.search-toolbar), [data-mha-list-search]');
      if (!search) continue;
      active.add(search);
      if (!this.#slots.has(search)) this.#slots.set(search, search.getAttribute("slot") ?? "");
      search.setAttribute("slot", "");
      search.setAttribute("data-mha-list-search", "");
      const subpage = root?.querySelector("hass-tabs-subpage");
      const row = root?.querySelector<HTMLElement>(".narrow-header-row");
      const old = row && this.#tools.get(row);
      if (row && subpage && layout.hasAttribute("narrow") && (!old || old.parent.isConnected)) {
        tools.add(row);
        if (!old) this.#tools.set(row, { parent: row.parentElement!, next: row.nextSibling });
        (old?.parent ?? row.parentElement)!.setAttribute("data-mha-list-tools-moved", "");
        row.setAttribute("slot", "header");
        row.setAttribute("data-mha-list-tools", "");
        if (row.parentElement !== subpage) subpage.append(row);
      }
    }
    for (const [search, slot] of this.#slots) if (!active.has(search)) {
      search.setAttribute("slot", slot);
      search.removeAttribute("data-mha-list-search");
      this.#slots.delete(search);
    }
    for (const [row, { parent, next }] of this.#tools) if (!tools.has(row)) {
      parent.removeAttribute("data-mha-list-tools-moved");
      row.setAttribute("slot", "header-row");
      row.removeAttribute("data-mha-list-tools");
      // A responsive render may already have discarded the old narrow Lit
      // template. Do not resurrect its row in the desktop table.
      if (parent.hasAttribute("narrow")) parent.insertBefore(row, next?.parentNode === parent ? next : null);
      else row.remove();
      this.#tools.delete(row);
    }
  }

  clear(): void { this.apply(new Set(), {}); }
}
