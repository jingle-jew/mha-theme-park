import { makeBackground, type Values } from "../registry";
import { framing } from "../wallpaper";
import { acrossShadow } from "./shadow";

/** Resolved preferences are shared by both native and Lovelace adapters. */
export function pageBackground(values: Values) {
  const paint = makeBackground(values["background.kind"], values["background.color"],
    values["background.end"], values["background.image"], values["background.angle"]);
  const blur = typeof values["background.blur"] === "string" ? values["background.blur"] : undefined;
  const dim = typeof values["background.dim"] === "number" ? values["background.dim"] : undefined;
  return { paint, blur, dim };
}

/** Measure the unscaled surface so the preview includes any frame insets. */
export function wallpaperSize(editor:Element) {
  const host=acrossShadow(editor,"home-assistant-main");
  const layer=host && getComputedStyle(host,"::before");
  return {
    width:parseFloat(layer?.width ?? "") || window.innerWidth,
    height:parseFloat(layer?.height ?? "") || window.innerHeight,
  };
}

/** Keep the wallpaper behind native content, without recoloring cards,
 * controls, dialogs, sidebars or embedded external documents. */
export function pageBackgroundRules(root: ShadowRoot, values: Values): string {
  const {paint,blur,dim} = pageBackground(values);
  if (paint === undefined && blur === undefined && dim === undefined) return "";
  const host=root.host, name=host.localName;
  // Home shortcuts render a native Lovelace view without a hui-root.
  // The application shell already paints the selected wallpaper once.
  if (["ha-panel-light", "ha-panel-climate", "ha-panel-security", "ha-panel-maintenance"].includes(name))
    return ":host { background-color:transparent!important; background-image:none!important; }" +
      (paint === undefined ? "" : "hui-view-background { opacity:0!important; }");
  if (acrossShadow(host,"ha-panel-lovelace,ha-panel-home,ha-sidebar,notification-drawer,ha-dialog,wa-dialog")) return "";
  if (name==="home-assistant-main") {
    const image = paint && values["background.kind"] === "image";
    const {fit,zoom,x,y,position} = framing(image ? values : {});
    // Scale around the same anchor used for positioning. Clip the enlarged
    // layer back to the original frame, including its rounded corners.
    const crop = (anchor:number) => anchor * (1 - 1/zoom) + "%";
    const scale = zoom === 1 ? "" : `
        transform-origin:${position}; transform:scale(${zoom});
        clip-path:inset(${crop(y)} ${crop(100-x)} ${crop(100-y)} ${crop(x)}
          round calc(var(--mha-frame-radius,0px) / ${zoom}));`;
    const veil=`linear-gradient(rgb(0 0 0 / ${dim??0}%),rgb(0 0 0 / ${dim??0}%))`;
    return `
      :host { isolation:isolate; }
      :host::before {
        content:""; position:fixed; z-index:-1; pointer-events:none;
        inset:var(--mha-frame-top,0px) var(--mha-frame-right,0px) var(--mha-frame-bottom,0px) var(--mha-frame-left,0px);
        border-radius:var(--mha-frame-radius,0px);
        background:${veil},${paint??"var(--ha-panel-background,var(--primary-background-color))"};
        background-position:${position}; background-size:${fit}; background-repeat:no-repeat;
        ${fit==="contain" ? "background-color:var(--primary-background-color);" : ""}
        ${scale}
        filter:blur(${zoom === 1 ? blur??"0px" : (parseFloat(blur??"0")/zoom)+"px"});
      }
      partial-panel-resolver::before { background:transparent!important; }
    `;
  }
  if (name==="ha-full-calendar" && acrossShadow(host,"ha-panel-calendar"))
    return "#calendar { background-color:transparent!important; --fc-classic-background:transparent; }";
  if (name==="ha-panel-app" || name==="ha-panel-iframe")
    return ":host { background-color:var(--mha-floating-panel-paint,transparent)!important; background-image:none!important; }";
  // These are native page hosts and layout shells, never their card surfaces.
  if (/^ha-(panel|config)-/.test(name) || ["hass-loading-screen","hass-subpage","hass-tabs-subpage","ha-top-app-bar-fixed","ha-two-pane-top-app-bar-fixed"].includes(name))
    return ":host { background-color:transparent!important; background-image:none!important; }";
  if (name==="mha-theme-park-editor") return ".shell { background:transparent!important; }";
  return "";
}
