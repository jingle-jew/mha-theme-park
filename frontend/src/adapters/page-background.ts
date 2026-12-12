import { makeBackground, type Values } from "../registry";
import { acrossShadow } from "./shadow";

/** Resolved preferences are shared by both native and Lovelace adapters. */
export function pageBackground(values: Values) {
  const paint = makeBackground(values["background.kind"], values["background.color"],
    values["background.end"], values["background.image"], values["background.angle"]);
  const blur = typeof values["background.blur"] === "string" ? values["background.blur"] : undefined;
  const dim = typeof values["background.dim"] === "number" ? values["background.dim"] : undefined;
  return { paint, blur, dim };
}

/** Keep the wallpaper behind native content, without recoloring cards,
 * controls, dialogs, sidebars or embedded external documents. */
export function pageBackgroundRules(root: ShadowRoot, values: Values): string {
  const {paint,blur,dim} = pageBackground(values);
  if (paint === undefined && blur === undefined && dim === undefined) return "";
  const host=root.host, name=host.localName;
  if (acrossShadow(host,"ha-panel-lovelace,ha-panel-home,ha-sidebar,notification-drawer,ha-dialog,wa-dialog")) return "";
  if (name==="home-assistant-main") {
    const veil=`linear-gradient(rgb(0 0 0 / ${dim??0}%),rgb(0 0 0 / ${dim??0}%))`;
    return `
      :host { isolation:isolate; }
      :host::before {
        content:""; position:fixed; z-index:-1; pointer-events:none;
        inset:var(--mha-frame-top,0px) var(--mha-frame-right,0px) var(--mha-frame-bottom,0px) var(--mha-frame-left,0px);
        border-radius:var(--mha-frame-radius,0px);
        background:${veil},${paint??"var(--ha-panel-background,var(--primary-background-color))"};
        background-position:center; background-size:cover; background-repeat:no-repeat;
        filter:blur(${blur??"0px"});
      }
      partial-panel-resolver::before { background:transparent!important; }
    `;
  }
  if (name==="ha-full-calendar" && acrossShadow(host,"ha-panel-calendar"))
    return "#calendar { background-color:transparent!important; --fc-classic-background:transparent; }";
  // These are native page hosts and layout shells, never their card surfaces.
  if (/^ha-(panel|config)-/.test(name) || ["hass-subpage","hass-tabs-subpage","ha-top-app-bar-fixed","ha-two-pane-top-app-bar-fixed"].includes(name))
    return ":host { background-color:transparent!important; background-image:none!important; }";
  if (name==="mha-theme-park-editor") return ".shell { background:transparent!important; }";
  return "";
}
