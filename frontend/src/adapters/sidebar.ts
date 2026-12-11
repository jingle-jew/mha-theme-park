import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

export const sidebarFloatingGap = "8px";
export const sidebarRadius = "var(--sidebar-border-radius,var(--ha-card-border-radius,var(--ha-border-radius-lg,12px)))";
export const sidebarBorder = "var(--ha-card-border-color,var(--divider-color,transparent))";
export const sidebarShadow = "var(--ha-card-box-shadow,var(--ha-box-shadow-l,none))";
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
      if (!root.host.querySelector("ha-sidebar") || !acrossShadow(root.host, "home-assistant-main")) return "";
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

export function sidebarSideRules(root: ShadowRoot, values: Values): string {
  const side = values["sidebar.position"];
  const explicit = side === "left" || side === "right";
  const right = side === "right";
  const edge = right ? "right" : "left", other = right ? "left" : "right";
  const floating = values["sidebar.floating"] === true;
  const host = root.host;
  if (host.localName === "home-assistant-main" && explicit) return `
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
  if (host.localName !== "ha-drawer") return "";
  const main = !!host.querySelector("ha-sidebar") && !!acrossShadow(host,"home-assistant-main");
  const notification = !!acrossShadow(host,"notification-drawer");
  if (!main && !notification) return "";
  const modalFloating = main ? floating : values["sidebar.notificationsFloating"] === true;
  let css = "";
  if (main && explicit) css += `
    .sidebar-shell {
      ${edge}:var(--mha-frame-${edge},0px); ${other}:auto;
      border-inline-start:0; border-inline-end:0;
      ${floating ? "" : `border-${other}:1px solid var(--divider-color,transparent);`}
    }
    .app-content {
      padding-inline-start:0!important; padding-inline-end:0!important;
      padding-${edge}:var(--ha-sidebar-width)!important;
      transition:padding-${edge} var(--ha-animation-duration-normal) ease,width var(--ha-animation-duration-normal) ease;
    }
    :host([type="dismissible"]:not([open])) .app-content { padding-${edge}:0!important; }
    :host([type="dismissible"]:not([open])) .sidebar-shell { transform:translateX(${right ? "100%" : "-100%"})!important; }
  `;
  if (explicit && modalFloating) css += `
    :host([type="modal"]) wa-drawer::part(dialog) {
      left:${right ? "auto" : "max(var(--mha-sidebar-gap,8px),var(--safe-area-inset-left,0px))"};
      right:${right ? "max(var(--mha-sidebar-gap,8px),var(--safe-area-inset-right,0px))" : "auto"};
    }`;
  return css;
}

export function notificationRules(root: ShadowRoot, values: Values, shadow = sidebarShadow): string {
  const host = root.host;
  const floating = values["sidebar.notificationsFloating"] === true;
  const side = values["sidebar.position"];
  if (host.localName === "notification-drawer") {
    const right = side === "right";
    return (side === "left" || right ? `
      ha-drawer { --ha-sidebar-width:min(100vw,calc(500px + var(--safe-area-inset-${right ? "right" : "left"},0px)))!important; }
      @media(max-width:870px) { ha-drawer { --ha-sidebar-width:100vw!important; } }
      .notifications { padding-left:0; padding-inline-start:0; padding-right:0; padding-${right ? "right" : "left"}:var(--safe-area-inset-${right ? "right" : "left"},0px); }
      ha-header-bar { --header-bar-padding:var(--safe-area-inset-top,0px) var(--safe-area-inset-right,0px) 0 var(--safe-area-inset-left,0px); }
      ${right ? "ha-icon-button-prev:dir(ltr){transform:scaleX(-1)}" : "ha-icon-button-prev:dir(rtl){transform:scaleX(-1)}"}
    ` : "") + (floating ? `
      ha-header-bar { --header-bar-padding:0!important; --app-header-background-color:transparent!important; --app-header-text-color:var(--primary-text-color)!important; }
      .notifications { background:transparent!important; padding:0!important; height:calc(100% - 1px - var(--header-height))!important; }
    ` : "");
  }
  if (host.localName !== "ha-drawer" || !acrossShadow(host,"notification-drawer") || !floating) return "";
  const color = values["sidebar.color"] ?? "var(--sidebar-background-color,var(--primary-background-color))";
  const paint = typeof values["sidebar.opacity"] === "number" ? `color-mix(in srgb,${color} ${values["sidebar.opacity"]}%,transparent)` : color;
  const edge = side === "right" ? "right" : side === "left" ? "left" : undefined;
  return `
    :host {
      --mha-notification-gap:8px;
      --mha-notification-top:max(var(--mha-notification-gap),var(--safe-area-inset-top,0px));
      --mha-notification-bottom:max(var(--mha-notification-gap),var(--safe-area-inset-bottom,0px));
      --mha-notification-left:max(var(--mha-notification-gap),var(--safe-area-inset-left,0px));
      --mha-notification-right:max(var(--mha-notification-gap),var(--safe-area-inset-right,0px));
    }
    wa-drawer { --size:min(var(--ha-sidebar-width,500px),calc(100vw - var(--mha-notification-left) - var(--mha-notification-right))); }
    wa-drawer::part(dialog) {
      /* HA can constrain the drawer to a full viewport width on mobile.
         Cap the actual dialog as well as --size so both safe-area gaps
         survive that native sizing rule. */
      max-width:calc(100vw - var(--mha-notification-left) - var(--mha-notification-right))!important;
      inset-block-start:var(--mha-notification-top);
      ${edge ? `${edge}:var(--mha-notification-${edge}); ${edge === "right" ? "left" : "right"}:auto;` : "inset-inline-start:max(var(--mha-notification-gap),var(--safe-area-inset-left,0px));"}
      height:calc(100% - var(--mha-notification-top) - var(--mha-notification-bottom));
      box-sizing:border-box; overflow:hidden;
      border-radius:${values["sidebar.radius"] ?? sidebarRadius};
      border:${values["sidebar.floatingBorderWidth"] ?? "1px"} solid ${values["sidebar.floatingBorder"] ?? sidebarBorder};
      box-shadow:${shadow};
      background:${paint}!important;
      ${typeof values["sidebar.blur"] === "string" ? `backdrop-filter:blur(${values["sidebar.blur"]});-webkit-backdrop-filter:blur(${values["sidebar.blur"]});` : ""}
    }`;
}

type PositionDrawer = HTMLElement & {direction?:"ltr"|"rtl"};
type WebDrawer = HTMLElement & {placement?:string};
export class DrawerPosition {
  #drawers = new Map<PositionDrawer,{direction:"ltr"|"rtl",applied:"ltr"|"rtl",observer:MutationObserver,web?:WebDrawer,placement?:string}>();
  #side?: "left"|"right";
  #sync(drawer:PositionDrawer) {
    const state=this.#drawers.get(drawer);
    if(!state || !this.#side)return;
    const dir=getComputedStyle(drawer).direction === "rtl" ? "rtl" : "ltr";
    const applied=this.#side==="right"?"rtl":"ltr";
    state.applied=applied;
    if(drawer.direction!==applied)drawer.direction=applied;
    const web=drawer.shadowRoot?.querySelector<WebDrawer>("wa-drawer");
    if(web!==state.web){
      state.web=web??undefined;
      state.placement=web?.placement;
      if(web)state.observer.observe(web,{attributes:true,attributeFilter:["placement"]});
    }
    const placement=(this.#side==="right")===(dir==="rtl")?"start":"end";
    if(web&&web.placement!==placement)web.placement=placement;
  }
  apply(drawers:ReadonlySet<HTMLElement>,side:unknown){
    this.#side=side==="left"||side==="right"?side:undefined;
    const targets=new Set([...drawers].filter(d=>!!d.querySelector("ha-sidebar")&&!!acrossShadow(d,"home-assistant-main")||!!acrossShadow(d,"notification-drawer"))) as Set<PositionDrawer>;
    for(const [drawer,state] of this.#drawers){
      if(this.#side&&targets.has(drawer)&&drawer.isConnected)continue;
      state.observer.disconnect();
      if(drawer.direction===state.applied)drawer.direction=state.direction;
      if(state.web&&state.placement)state.web.placement=state.placement;
      this.#drawers.delete(drawer);
    }
    if(!this.#side)return;
    for(const drawer of targets){
      if(!this.#drawers.has(drawer)){
        const observer=new MutationObserver(()=>this.#sync(drawer));
        const direction=drawer.direction??(getComputedStyle(drawer).direction==="rtl"?"rtl":"ltr");
        this.#drawers.set(drawer,{direction,applied:direction,observer});
        observer.observe(drawer,{attributes:true,attributeFilter:["direction","type"]});
        if(drawer.shadowRoot)observer.observe(drawer.shadowRoot,{childList:true});
      }
      this.#sync(drawer);
    }
  }
}
