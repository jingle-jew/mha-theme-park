import type { Values } from "../registry";
import { acrossShadow } from "./shadow";

/** Motion is independent of the surfaces' appearance. Native panel
 * transitions are deliberately untouched until their own adapter exists. */
export function animationRules(root: ShadowRoot, values: Values): string {
  const name=root.host.localName;
  const nativeSettings=values["animations.settingsItems"]===true&&(
    ["ha-config-navigation-list","ha-config-info"].includes(name)||
    (["ha-config-repairs","ha-config-updates"].includes(name)&&!!acrossShadow(root.host,"ha-config-dashboard")));
  const children=name==="ha-sidebar"&&values["animations.sidebarItems"]===true?
    ":is(ha-icon,ha-svg-icon,.item-text)":
    ["ha-config-navigation-list","ha-config-info","mha-theme-park-editor"].includes(name)&&values["animations.settingsItems"]===true?
    ':is([slot="start"],[slot="headline"],[slot="supporting-text"])':undefined;
  const alerts=name==="ha-config-dashboard"&&values["animations.settingsItems"]===true&&values["native.collapsibleAlerts"]===true;
  if(!children&&!alerts&&!nativeSettings)return "";
  const duration=Math.max(50,Math.min(500,Number(values["animations.duration"])||160));
  const enabled=':not([disabled]):not([aria-disabled="true"])';
  const item=name==="mha-theme-park-editor"?'.native-library ha-list-item-button[data-mha-page]'+enabled:'ha-list-item-button'+enabled;
  const fallback='.native-library .module-link[data-mha-page]'+enabled;
  // The native anchor contains both the label and icon. Move it as one
  // unit, leaving the separate expansion button and Lit text nodes intact.
  const target=(suffix:string)=>alerts?
    '.dashboard-alert-card[data-mha-alert] > .dashboard-alert-title > a'+enabled+suffix:
    nativeSettings?
    `${item}${suffix}::part(start), ${item}${suffix}::part(content)`:
    `${item}${suffix} > ${children}`+(name==="mha-theme-park-editor"?`, ${fallback}${suffix} > span`:"");
  return `@media (hover:hover) and (prefers-reduced-motion:no-preference) {
    ${target("")} { transition:transform ${duration}ms ease; }
    ${target(":hover")} { transform:translateX(3px); }
    ${target(":dir(rtl):hover")} { transform:translateX(-3px); }
  }`;
}
