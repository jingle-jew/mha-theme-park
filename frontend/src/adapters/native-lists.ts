import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { cardPaint } from "./shadows";
import { mobilePhone } from "./header";
import { sidebarFloatingGap } from "./sidebar";

const excluded = "ha-dialog,ha-adaptive-dialog,ha-bottom-sheet,wa-dialog,hui-root,ha-card";

/** Scope to HA's full-page list layout, never to tables embedded elsewhere. */
export function nativeListLayout(element: Element): Element | null {
  if (acrossShadow(element, excluded)) return null;
  return acrossShadow(element, "hass-tabs-subpage-data-table");
}

export function nativeListRules(root: ShadowRoot, values: Values, surface: string): string {
  if (mobilePhone() || values["native.floatingLists"] !== true || !nativeListLayout(root.host)) return "";
  switch (root.host.localName) {
    case "hass-tabs-subpage-data-table":
      return `@media (min-width:871px) {
        :host { background:transparent!important; min-height:0; height:calc(100dvh - var(--mha-frame-y,0px))!important; }
        :host > hass-tabs-subpage { height:100%; }
        :host > hass-tabs-subpage > ha-data-table { height:100%!important; min-height:0; flex:1 1 0; --ha-data-table-background:transparent; }
        .table-header, .narrow-header-row { background:transparent; }
        .pane { height:100%!important; display:flex!important; flex-direction:column; }
        .pane-content { height:auto; flex:1; min-height:0; overflow:auto; }
      }`;
    case "hass-tabs-subpage":
      return `@media (min-width:871px) {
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
        /* Match the single-pane translucent-header rule's specificity too.
           The toolbar stays above this surface, so closing filters must not
           reserve a second toolbar height inside it. */
        :host .container > .content,
        :host .toolbar + .container:not(:has(> .pane)) > .content {
          display:flex; flex-direction:column; min-width:0; min-height:0;
          height:100%!important; margin:0!important; padding-top:0!important;
          overflow:hidden; background:transparent;
        }
        .content > slot:not([name]) { display:contents; }
        :host #tabbar.bottom-bar { position:relative; bottom:auto; }
        .pane { min-height:0; }
      }`;
    case "ha-data-table":
      return `@media (min-width:871px) {
        .mdc-data-table { background:transparent; border:0!important; border-radius:0; box-shadow:none; backdrop-filter:none; }
        /* Keep row separators, hover/selection tints and sticky header geometry.
           Sticky group labels need an opaque backing as rows pass underneath. */
        .mdc-data-table__row:has(.group-header), .sticky-group-header {
          background-color:${cardPaint};
        }
      }`;
    default: return "";
  }
}
