import { mobilePhone } from "./header";
import type { HassElement } from "../ha";
import { cardPaint } from "./shadows";
import { acrossShadow, type ShadowWatch } from "./shadow";
import { sidebarFloatingGap } from "./sidebar";

export const customPanelLayoutTags = ["ha-top-app-bar-fixed", "ha-two-pane-top-app-bar-fixed", "hass-subpage", "hass-tabs-subpage"];
const nativeLayout = "data-mha-native-layout";
const layoutBoundary = "partial-panel-resolver > ha-panel-custom,ha-dialog,ha-bottom-sheet,wa-dialog,ha-card,hui-root";

export class CustomPanelLayouts {
  #native = new Set<Element>();
  #header?: HTMLElement;
  #loadingHeader = false;

  constructor(private readonly changed: () => void) {}

  apply(watch: ShadowWatch, main: HassElement | undefined, enabled: boolean): void {
    if (!enabled || !main) { this.clear(); return; }
    const native = new Set<Element>();
    for (const tag of customPanelLayoutTags) for (const layout of watch.of(tag)) {
      // A native dialog or card may appear inside a self-contained app. Only
      // the page layout itself determines whether the app needs a frame.
      const panel = acrossShadow(layout, layoutBoundary);
      if (panel?.localName === "ha-panel-custom") native.add(panel);
    }
    for (const panel of this.#native) if (!native.has(panel)) panel.removeAttribute(nativeLayout);
    for (const panel of native) if (!this.#native.has(panel)) panel.setAttribute(nativeLayout, "");
    this.#native = native;
    this.#applyHeader(main);
  }

  clear(): void {
    for (const panel of this.#native) panel.removeAttribute(nativeLayout);
    this.#native.clear();
    this.#header?.remove();
    this.#header = undefined;
  }

  #applyHeader(main: HassElement): void {
    const resolver = main.shadowRoot?.querySelector<HTMLElement & { createLoadingScreen?: () => HTMLElement }>("ha-drawer > partial-panel-resolver");
    const panel = resolver?.lastElementChild;
    const customContent = panel?.localName === "ha-panel-custom" && panel.querySelector(":scope > :not(style,mha-theme-park-panel)");
    const appFrame = panel?.localName === "ha-panel-app" && panel.shadowRoot?.querySelector("iframe");
    const needsHeader = (panel && customContent && !this.#native.has(panel) &&
      (customContent.localName === "iframe" || customElements.get(customContent.localName))) ||
      (appFrame && !appFrame.matches(".kiosk-mode") && !panel?.shadowRoot?.querySelector(".header"));
    if (!resolver || !needsHeader || main.hass?.kioskMode) {
      this.#header?.remove();
      return;
    }
    if (!customElements.get("ha-top-app-bar-fixed")) {
      if (!this.#loadingHeader) {
        this.#loadingHeader = true;
        // HA's loading-screen factory imports its native app bar on demand.
        resolver.createLoadingScreen?.();
        void customElements.whenDefined("ha-top-app-bar-fixed").then(this.changed);
      }
      return;
    }
    if (!this.#header) {
      this.#header = document.createElement("ha-top-app-bar-fixed");
      this.#header.dataset.mhaPanelHeader = "";
      this.#header.setAttribute("slot", "appContent");
      this.#header.setAttribute("back-button", "");
    }
    this.#header.toggleAttribute("narrow", !!(main as HassElement & { narrow?: boolean }).narrow);
    if (this.#header.nextElementSibling !== resolver) resolver.before(this.#header);
  }
}

export function floatingPanelRules(surface: string): string {
  if (mobilePhone()) return "";

  const frame = `
    border-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,12px));
    border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));
    background-color:var(--mha-floating-panel-paint,${cardPaint})!important;
    box-shadow:var(--ha-card-box-shadow,none);
    backdrop-filter:var(--ha-card-backdrop-filter,none);
    -webkit-backdrop-filter:var(--ha-card-backdrop-filter,none);
    ${surface}
  `;
  const gap = `var(--mha-sidebar-gap,${sidebarFloatingGap})`;
  // The resolver owns these panel hosts. HA mounts the app or iframe inside
  // them and keeps its navigation and lifecycle when the frame is toggled.
  const custom = `ha-panel-custom:not([${nativeLayout}])`;
  const customContent = ":not(style,mha-theme-park-panel)";
  const panels = `:is(${custom}:has(> ${customContent}), ha-panel-app, ha-panel-iframe)`;
  const resolver = "partial-panel-resolver";
  return `@media (min-width:871px) {
    ${resolver}:has(> ${custom} > ${customContent}, > ha-panel-app, > ha-panel-iframe) {
      box-sizing:border-box;
      padding:${gap};
    }
    ${resolver} > ${panels} {
      display:block; height:100%; box-sizing:border-box;
      min-width:0; min-height:0; overflow:hidden;
      --mha-page-header-top:var(--mha-page-header-base-top,var(--safe-area-inset-top,0px));
      ${frame}
    }
    ${resolver} > ${custom}:has(> ${customContent}) {
      /* Keep fixed custom content inside the panel and long pages scrollable. */
      contain:layout;
      overflow:auto;
    }
    ${resolver} > ${custom} > iframe {
      /* HA's embedded custom-panel frame defaults to viewport height. */
      height:100%!important;
    }
  }`;
}
