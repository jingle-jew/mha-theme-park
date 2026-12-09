import type { Values } from "../registry";
import { sidebarFloatingGap, sidebarRadius } from "./sidebar";

/** Keep automatic outer and inner arcs concentric. An explicit radius
 * remains independent, and the gap is inside the frame, not its margin. */
export function frameRadius(values: Values, automatic = false): string {
  if (!automatic && typeof values["frame.radius"] === "string") return values["frame.radius"];
  if (values["sidebar.floating"] === true)
    return `calc(${values["sidebar.radius"] ?? sidebarRadius} + ${sidebarFloatingGap})`;
  return String(values["shape.cards"] ?? "24px");
}


function frameSidebarCorners(values: Values): string {
  const side=values["sidebar.position"];
  if(side==="right") return "border-top-right-radius:var(--mha-frame-radius);border-bottom-right-radius:var(--mha-frame-radius);";
  if(side==="left") return "border-top-left-radius:var(--mha-frame-radius);border-bottom-left-radius:var(--mha-frame-radius);";
  return "border-start-start-radius:var(--mha-frame-radius);border-end-start-radius:var(--mha-frame-radius);";
}

export function frameRules(name: string, values: Values): string {
  switch (name) {
    case "home-assistant-main":
      return `
        :host {
          /* Prevent the drawer's top margin from collapsing through the
             inline HA hosts into the viewport-sized body. Keep overflow
             visible so native Lovelace window scrolling still works. */
          display: flow-root;
          height: 100dvh;
          box-sizing: border-box;
          --mha-frame-gap: min(${values["frame.margin"] ?? "14px"}, 4vw, 4vh);
          --mha-frame-top: max(var(--mha-frame-gap), var(--safe-area-inset-top, 0px));
          --mha-frame-bottom: max(var(--mha-frame-gap), var(--safe-area-inset-bottom, 0px));
          --mha-frame-left: max(var(--mha-frame-gap), var(--safe-area-inset-left, 0px));
          --mha-frame-right: max(var(--mha-frame-gap), var(--safe-area-inset-right, 0px));
          --mha-frame-x: calc(var(--mha-frame-left) + var(--mha-frame-right));
          --mha-frame-y: calc(var(--mha-frame-top) + var(--mha-frame-bottom));
          --mha-frame-radius: ${frameRadius(values)};
          --mha-frame-rim: ${values["frame.border"] ?? "color-mix(in srgb,var(--divider-color) 72%,transparent)"};
          --mha-frame-outside: color-mix(in srgb, var(--primary-background-color) 89%, var(--primary-text-color));
        }
        ha-drawer {
          margin: var(--mha-frame-top) var(--mha-frame-right) var(--mha-frame-bottom) var(--mha-frame-left);
          height: calc(100% - var(--mha-frame-y));
        }
        :host(:not([modal])) ha-sidebar {
          height: 100% !important;
          ${values["sidebar.floating"] === true ? "" : frameSidebarCorners(values)}

          --safe-area-inset-top: 0px;
          --safe-area-inset-bottom: 0px;
        }
        partial-panel-resolver::before {
          inset: var(--mha-frame-top) var(--mha-frame-right) var(--mha-frame-bottom) var(--mha-frame-left);
          border-radius: var(--mha-frame-radius);
        }
        :host::after {
          content: "";
          position: fixed;
          inset: var(--mha-frame-top) var(--mha-frame-right) var(--mha-frame-bottom) var(--mha-frame-left);
          border-radius: var(--mha-frame-radius);
          box-shadow: inset 0 0 0 1px var(--mha-frame-rim), 0 0 0 100vmax var(--mha-frame-outside);
          z-index: 7;
          pointer-events: none;
        }`;
    case "ha-drawer":
      return `
        .sidebar-shell {
          top: var(--mha-frame-top) !important;
          height: calc(100% - var(--mha-frame-y)) !important;
          ${values["sidebar.floating"] === true ? "" : frameSidebarCorners(values)}

        }`;
    case "ha-top-app-bar-fixed":
    case "ha-two-pane-top-app-bar-fixed":
      return `
        :host {
          height: var(--mha-frame-app-height, calc(100dvh - var(--mha-frame-y))) !important;
          --safe-area-inset-top: 0px;
          --safe-area-inset-bottom: 0px;
        }`;
    case "ha-panel-media-browser":
      return `
        :host {
          display:grid;
          grid-template-rows:minmax(0,1fr) auto;
          height:calc(100dvh - var(--mha-frame-y));
          min-width:0;min-height:0;
          --safe-area-inset-left:0px;
          --safe-area-inset-right:0px;
        }
        ha-top-app-bar-fixed { --mha-frame-app-height:100%; min-height:0; }
        ha-media-player-browse { height:100%!important; }
        ha-bar-media-player {
          position:relative!important;
          bottom:auto!important;
          inset-inline:auto!important;
          width:100%!important;
          min-width:0;
          margin-inline:0!important;
        }`;
    case "ha-panel-calendar":
      return `
        ha-full-calendar {
          height: calc(100dvh - var(--mha-frame-y) - var(--header-height, 0px)) !important;
        }`;
    case "ha-panel-todo":
      return `
        .fab {
          bottom: calc(16px + var(--mha-frame-bottom)) !important;
          inset-inline-end: calc(16px + var(--mha-frame-right)) !important;
        }`;
    case "hui-root":
      return `
        .header {
          top: var(--mha-frame-top) !important;
          width: max(0px, calc(var(--ha-top-app-bar-width, 100%) - var(--mha-frame-x))) !important;
          padding-top: 0 !important;
        }
        .narrow .header {
          border-radius: var(--mha-frame-radius) var(--mha-frame-radius) 0 0;
        }
        hui-view-container {
          min-height: calc(100dvh - var(--mha-frame-y)) !important;
          --safe-area-inset-top: 0px !important;
          --view-container-inset-bottom: var(--mha-frame-bottom) !important;
        }
        hui-view-background {
          border-radius: var(--mha-frame-radius);
        }`;
    default:
      return "";
  }
}
