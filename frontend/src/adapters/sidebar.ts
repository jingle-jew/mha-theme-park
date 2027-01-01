import type { Values } from "../registry";
import { acrossShadow } from "./shadow";
import { cardPaint } from "./shadows";

export const sidebarFloatingGap = "8px";
export const sidebarRadius = "var(--sidebar-border-radius,var(--ha-card-border-radius,var(--ha-border-radius-lg,12px)))";
export const sidebarBorder = "var(--ha-card-border-color,var(--divider-color,transparent))";
export const sidebarShadow = "var(--ha-card-box-shadow,var(--ha-box-shadow-l,none))";

function mainSidebarDrawer(host: Element): boolean {
  return host.localName === "ha-drawer" && !!host.querySelector("ha-sidebar") &&
    !!acrossShadow(host, "home-assistant-main");
}

export function floatingSidebarRules(root: ShadowRoot, values: Values, shadow = sidebarShadow): string {
  switch (root.host.localName) {
    case "home-assistant-main":
      if (!root.querySelector("ha-drawer > ha-sidebar")) return "";
      return `
        :host {
          --mha-sidebar-gap: ${sidebarFloatingGap};
          --mha-sidebar-radius: ${values["sidebar.radius"] ?? sidebarRadius};
          --mha-sidebar-border-width: ${values["sidebar.floatingBorderWidth"] ?? "1px"};
          --mha-sidebar-border: ${values["sidebar.floatingBorder"] ?? sidebarBorder};
          --mha-sidebar-shadow: ${shadow};
        }
        :host(:not([modal])) {
          --ha-sidebar-width: calc(56px + var(--mha-sidebar-edge-inset,var(--safe-area-inset-left,0px)) + 2 * var(--mha-sidebar-gap));
        }
        :host([expanded]:not([modal])) {
          --ha-sidebar-width: calc(var(--ha-sidebar-expanded-width, 256px) + var(--mha-sidebar-edge-inset,var(--safe-area-inset-left,0px)) + 2 * var(--mha-sidebar-gap));
        }`;
    case "ha-drawer":
      if (!mainSidebarDrawer(root.host)) return "";
      return `
        .sidebar-shell:has(slot) {
          padding: max(var(--mha-sidebar-gap), calc(var(--safe-area-inset-top, 0px) - var(--mha-frame-top, 0px)))
            var(--mha-sidebar-gap)
            max(var(--mha-sidebar-gap), calc(var(--safe-area-inset-bottom, 0px) - var(--mha-frame-bottom, 0px)));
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

type DrawerSide = "left" | "right";

export function drawerSide(value: unknown): DrawerSide | undefined {
  return value === "left" || value === "right" ? value : undefined;
}

export function notificationSide(values: Values): DrawerSide | undefined {
  return drawerSide(values["sidebar.notificationsPosition"]) ?? drawerSide(values["sidebar.position"]);
}

export function sidebarDividerRules(root: ShadowRoot, values: Values): string {
  if (!mainSidebarDrawer(root.host)) return "";
  const side = drawerSide(values["sidebar.position"]);
  const divider = values["sidebar.dividers"];
  const color = values["sidebar.border"];
  const floating = values["sidebar.floating"] === true;
  if (!side && divider === undefined && color === undefined && !floating) return "";

  // HA draws the divider on the shell around the slotted sidebar.
  const fallback = side ? "transparent" : "rgba(0,0,0,0.12)";
  const border = floating || divider === false ? "0" : `1px solid ${color ?? `var(--divider-color,${fallback})`}`;
  const modal = divider !== undefined || color !== undefined
    ? `:host([type="modal"]) ::slotted(ha-sidebar) { border-inline-end:${border}!important; }`
    : "";
  return modal + (side ? `.sidebar-shell {
    border-left:${side === "right" ? border : "0"}!important;
    border-right:${side === "left" ? border : "0"}!important;
  }` : `.sidebar-shell { border-inline-end:${border}!important; }`);
}

export function sidebarSideRules(root: ShadowRoot, values: Values): string {
  const side = drawerSide(values["sidebar.position"]);
  if (!side) return "";
  const right = side === "right";
  const edge = right ? "right" : "left", other = right ? "left" : "right";
  const floating = values["sidebar.floating"] === true;
  const host = root.host;
  if (host.localName === "home-assistant-main") return `
    :host {
      --mha-sidebar-edge-inset:var(--safe-area-inset-${edge},0px);
    }
    :host(:not([modal])) {
      --ha-sidebar-width:calc(56px + var(--mha-sidebar-edge-inset) ${floating ? "+ 2 * var(--mha-sidebar-gap,8px)" : ""});
      --safe-area-content-inset-${edge}:0px;
      --safe-area-content-inset-${other}:var(--safe-area-inset-${other},0px);
    }
    :host([expanded]:not([modal])) {
      --ha-sidebar-width:calc(var(--ha-sidebar-expanded-width,256px) + var(--mha-sidebar-edge-inset) ${floating ? "+ 2 * var(--mha-sidebar-gap,8px)" : ""});
    }
    :host([modal]) { --safe-area-content-inset-right:var(--safe-area-inset-right,0px); --safe-area-content-inset-left:var(--safe-area-inset-left,0px); }
    :host(:not([modal])) ha-sidebar {
      --safe-area-inset-${other}:0px;
      --safe-area-inset-${edge}:var(--mha-sidebar-edge-inset);
      ${values["frame.enabled"] === true && !floating ? `border-radius:${right ? "0 var(--mha-frame-radius) var(--mha-frame-radius) 0" : "var(--mha-frame-radius) 0 0 var(--mha-frame-radius)"};` : ""}
    }`;
  if (!mainSidebarDrawer(host)) return "";
  return `
    .sidebar-shell {
      ${edge}:var(--mha-frame-${edge},0px); ${other}:auto;
    }
    .app-content {
      padding-inline-start:0!important; padding-inline-end:0!important;
      padding-${edge}:var(--ha-sidebar-width)!important;
      transition:padding-${edge} var(--ha-animation-duration-normal) ease,width var(--ha-animation-duration-normal) ease;
    }
    :host([type="dismissible"]:not([open])) .app-content { padding-${edge}:0!important; }
    :host([type="dismissible"]:not([open])) .sidebar-shell { transform:translateX(${right ? "100%" : "-100%"})!important; }
    ${floating ? `
    :host([type="modal"]) wa-drawer::part(dialog) {
      left:${right ? "auto" : "max(var(--mha-sidebar-gap,8px),var(--safe-area-inset-left,0px))"};
      right:${right ? "max(var(--mha-sidebar-gap,8px),var(--safe-area-inset-right,0px))" : "auto"};
    }` : ""}`;
}

export function notificationRules(root: ShadowRoot, values: Values, shadow = sidebarShadow): string {
  const host = root.host;
  const compact = values["sidebar.notificationsTransparent"] === true;
  const floating = !compact && values["sidebar.notificationsFloating"] === true;
  const side = notificationSide(values);
  if (compact && host.localName === "ha-header-bar" && acrossShadow(host,"notification-drawer")) return `
    #navigation, #actions { padding-inline:0!important; }
    .title { padding-inline-start:0!important; font-size:var(--ha-font-size-l,18px)!important; font-weight:600!important; }
  `;
  if (compact && host.localName === "persistent-notification-item" && acrossShadow(host,"notification-drawer")) {
    const color = values["cards.color"];
    const surface = typeof color === "string" && color !== "transparent" ? color : cardPaint;
    return `
    notification-item-template:not(:has(> [slot="header"])) { --mha-notification-content-right:44px; }
    notification-item-template > ha-button[slot="actions"]::part(base) {
      --mha-notification-dismiss-tint:14%;
      box-sizing:border-box;
      width:32px;
      height:32px;
      min-width:0;
      min-height:0;
      padding:0!important;
      border:0!important;
      border-radius:50%!important;
      background:transparent!important;
      color:var(--primary-text-color)!important;
    }
    notification-item-template > ha-button[slot="actions"]::part(base):hover {
      --mha-notification-dismiss-tint:22%;
    }
    notification-item-template > ha-button[slot="actions"]::part(base):active {
      --mha-notification-dismiss-tint:30%;
    }
    notification-item-template > ha-button[slot="actions"]::part(label) {
      position:absolute;
      clip-path:inset(50%);
    }
    notification-item-template > ha-button[slot="actions"]::part(base)::before {
      content:"";
      width:22px;
      height:22px;
      border-radius:50%;
      background:linear-gradient(currentColor,currentColor) center / 12px 1.5px no-repeat,
        linear-gradient(currentColor,currentColor) center / 1.5px 12px no-repeat,
        color-mix(in srgb,currentColor var(--mha-notification-dismiss-tint),${surface});
      transform:rotate(45deg);
      forced-color-adjust:none;
    }
    @media (forced-colors:active) {
      notification-item-template > ha-button[slot="actions"]::part(base)::before {
        color:ButtonText;
        outline:1px solid ButtonText;
        outline-offset:-1px;
      }
    }
  `;
  }
  if (compact && host.localName === "notification-item-template" &&
      acrossShadow(host,"persistent-notification-item") && acrossShadow(host,"notification-drawer")) return `
    ha-card { position:relative; overflow:visible; }
    ha-card > div.header { padding-right:44px; overflow-wrap:anywhere; }
    ha-card > .contents { padding-right:var(--mha-notification-content-right,16px); }
    ha-card > .actions {
      position:absolute;
      top:-12px;
      right:-12px;
      z-index:1;
      padding:0;
      border:0;
    }
  `;
  if (host.localName === "notification-drawer") {
    const right = side === "right";
    const position = side ? `
      ha-drawer { --ha-sidebar-width:min(100vw,calc(500px + var(--safe-area-inset-${right ? "right" : "left"},0px)))!important; }
      @media(max-width:870px) { ha-drawer { --ha-sidebar-width:100vw!important; } }
      .notifications { padding-left:0; padding-inline-start:0; padding-right:0; padding-${right ? "right" : "left"}:var(--safe-area-inset-${right ? "right" : "left"},0px); }
      ha-header-bar { --header-bar-padding:var(--safe-area-inset-top,0px) var(--safe-area-inset-right,0px) 0 var(--safe-area-inset-left,0px); }
      ${right ? "ha-icon-button-prev:dir(ltr){transform:scaleX(-1)}" : "ha-icon-button-prev:dir(rtl){transform:scaleX(-1)}"}
    ` : "";
    if (compact) return position + `
      ha-header-bar {
        min-width:0;
        --header-height:44px;
        --header-bar-padding:0 var(--ha-space-2,8px)!important;
        --app-header-background-color:transparent!important;
        --app-header-backdrop-filter:none!important;
        --app-header-text-color:var(--primary-text-color)!important;
        border-bottom:0!important;
      }
      .notifications { display:contents!important; background:transparent!important; }
      .list-container, .empty { grid-row:2; }
      /* Keep the overhanging corner button inside the native scroller. */
      .list-container { padding-block-start:14px!important; }
      .notification {
        box-sizing:border-box;
        padding:0 14px var(--ha-space-3,12px) var(--ha-space-2,8px)!important;
      }
      .notification-actions {
        grid-row:3;
        display:flex;
        justify-content:right!important;
        border:0!important;
        padding:var(--ha-space-2,8px) 14px var(--ha-space-2,8px) var(--ha-space-2,8px)!important;
        white-space:nowrap;
      }
    `;
    return position + (floating ? `
      ha-header-bar { --header-bar-padding:0!important; --app-header-background-color:transparent!important; --app-header-text-color:var(--primary-text-color)!important; }
      .notifications { background:transparent!important; padding:0!important; height:calc(100% - 1px - var(--header-height))!important; }
    ` : "");
  }
  if (host.localName !== "ha-drawer" || !acrossShadow(host,"notification-drawer") || (!floating && !compact)) return "";
  const color = values["sidebar.color"] ?? "var(--sidebar-background-color,var(--primary-background-color))";
  const paint = typeof values["sidebar.opacity"] === "number" ? `color-mix(in srgb,${color} ${values["sidebar.opacity"]}%,transparent)` : color;
  const availableWidth = "calc(100vw - var(--mha-notification-left) - var(--mha-notification-right))";
  const width = compact
    ? "min(calc(384px + var(--mha-notification-outer)),calc(100vw - var(--mha-notification-inner)))"
    : `min(var(--ha-sidebar-width,500px),${availableWidth})`;
  const offset = compact ? "0" : `var(--mha-notification-${side})`;
  const inset = side
    ? `${side}:${offset}; ${side === "right" ? "left" : "right"}:auto;`
    : `inset-inline-start:${compact ? "0" : "var(--mha-notification-left)"};`;
  return `
    :host {
      --mha-notification-gap:8px;
      --mha-notification-top:max(var(--mha-notification-gap),var(--safe-area-inset-top,0px));
      --mha-notification-bottom:max(var(--mha-notification-gap),var(--safe-area-inset-bottom,0px));
      --mha-notification-left:max(var(--mha-notification-gap),var(--safe-area-inset-left,0px));
      --mha-notification-right:max(var(--mha-notification-gap),var(--safe-area-inset-right,0px));
      ${compact ? `
        --mha-notification-veil-edge:${side ?? "left"};
        --mha-notification-outer:var(--mha-notification-${side ?? "left"});
        --mha-notification-inner:var(--mha-notification-${side === "right" ? "left" : "right"});
      ` : ""}
    }
    ${compact && !side ? `
      :host(:dir(rtl)) {
        --mha-notification-veil-edge:right;
        --mha-notification-outer:var(--mha-notification-right);
        --mha-notification-inner:var(--mha-notification-left);
      }
    ` : ""}
    wa-drawer { --size:${width}; }
    wa-drawer::part(dialog) {
      /* Keep the opposite safe-area gap when HA uses full-width drawers. */
      max-width:${compact ? width : availableWidth}!important;
      inset-block-start:${compact ? "0" : "var(--mha-notification-top)"};
      ${inset}
      height:${compact ? "100%" : "calc(100% - var(--mha-notification-top) - var(--mha-notification-bottom))"};
      box-sizing:border-box; overflow:hidden;
      ${compact ? `
        border:0!important; border-radius:0!important; box-shadow:none!important;
        background:transparent!important;
        backdrop-filter:none!important; -webkit-backdrop-filter:none!important;
      ` : `
        border-radius:${values["sidebar.radius"] ?? sidebarRadius};
        border:${values["sidebar.floatingBorderWidth"] ?? "1px"} solid ${values["sidebar.floatingBorder"] ?? sidebarBorder};
        box-shadow:${shadow};
        background:${paint}!important;
        ${typeof values["sidebar.blur"] === "string" ? `backdrop-filter:blur(${values["sidebar.blur"]});-webkit-backdrop-filter:blur(${values["sidebar.blur"]});` : ""}
      `}
    }
    ${compact ? `
      wa-drawer::part(body) {
        display:grid;
        grid-template-columns:minmax(0,1fr);
        grid-template-rows:auto minmax(0,max-content) auto;
        align-content:start;
        box-sizing:border-box;
        padding-block:var(--mha-notification-top) var(--mha-notification-bottom)!important;
        padding-${side ?? "inline-start"}:var(--mha-notification-outer)!important;
        overflow:hidden;
        position:relative;
        isolation:isolate;
      }
      wa-drawer::part(body)::before {
        content:"";
        position:absolute;
        inset:0;
        z-index:-1;
        pointer-events:none;
        background:linear-gradient(to var(--mha-notification-veil-edge),
          transparent, color-mix(in srgb,var(--primary-background-color,Canvas) 45%,transparent));
        backdrop-filter:blur(10px);
        -webkit-backdrop-filter:blur(10px);
        mask-image:linear-gradient(to var(--mha-notification-veil-edge),transparent,black 40%),
          linear-gradient(to bottom,black 45%,transparent);
        mask-composite:intersect;
      }
      wa-drawer::part(dialog)::backdrop {
        background:transparent!important;
        backdrop-filter:none!important; -webkit-backdrop-filter:none!important;
      }
    ` : ""}`;
}

type PositionDrawer = HTMLElement & {direction?:"ltr"|"rtl"};
type WebDrawer = HTMLElement & {placement?:string};
export class DrawerPosition {
  #drawers = new Map<PositionDrawer,{side:DrawerSide,direction:"ltr"|"rtl",applied:"ltr"|"rtl",observer:MutationObserver,web?:WebDrawer,placement?:string}>();
  #sync(drawer:PositionDrawer) {
    const state=this.#drawers.get(drawer);
    if(!state)return;
    const dir=getComputedStyle(drawer).direction === "rtl" ? "rtl" : "ltr";
    const applied=state.side==="right"?"rtl":"ltr";
    state.applied=applied;
    if(drawer.direction!==applied)drawer.direction=applied;
    const web=drawer.shadowRoot?.querySelector<WebDrawer>("wa-drawer");
    if(web!==state.web){
      state.web=web??undefined;
      state.placement=web?.placement;
      if(web)state.observer.observe(web,{attributes:true,attributeFilter:["placement"]});
    }
    const placement=(state.side==="right")===(dir==="rtl")?"start":"end";
    if(web&&web.placement!==placement)web.placement=placement;
  }
  apply(drawers:ReadonlySet<HTMLElement>,values:Values){
    const targets=new Map<PositionDrawer,DrawerSide>();
    for(const drawer of drawers){
      if(!drawer.isConnected)continue;
      const side=acrossShadow(drawer,"notification-drawer") ? notificationSide(values) :
        drawer.querySelector("ha-sidebar")&&acrossShadow(drawer,"home-assistant-main") ? drawerSide(values["sidebar.position"]) : undefined;
      if(side)targets.set(drawer,side);
    }
    for(const [drawer,state] of this.#drawers){
      if(targets.has(drawer))continue;
      state.observer.disconnect();
      if(drawer.direction===state.applied)drawer.direction=state.direction;
      if(state.web&&state.placement)state.web.placement=state.placement;
      this.#drawers.delete(drawer);
    }
    for(const [drawer,side] of targets){
      const state=this.#drawers.get(drawer);
      if(state)state.side=side;
      else {
        const observer=new MutationObserver(()=>this.#sync(drawer));
        const direction=drawer.direction??(getComputedStyle(drawer).direction==="rtl"?"rtl":"ltr");
        this.#drawers.set(drawer,{side,direction,applied:direction,observer});
        observer.observe(drawer,{attributes:true,attributeFilter:["direction","type"]});
        if(drawer.shadowRoot)observer.observe(drawer.shadowRoot,{childList:true});
      }
      this.#sync(drawer);
    }
  }
}
