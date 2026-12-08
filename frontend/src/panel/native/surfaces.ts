import { t } from "../../i18n";
import { html, nothing, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import type { NativeCompatibility } from "./compatibility";

type Content = TemplateResult | string;
export function card(ui: NativeCompatibility, content: Content, title?: string): TemplateResult {
  return ui.available("ha-card") ? html`<ha-card .header=${title}>${content}</ha-card>` :
    html`<section aria-label=${title ?? nothing}>${title ? html`<h2>${title}</h2>` : nothing}${content}</section>`;
}

export function settingsRow(ui: NativeCompatibility, label: string, control: Content, description?: string): TemplateResult {
  return ui.available("ha-settings-row") ? html`<ha-settings-row>
    <span slot="heading">${label}</span>${description ? html`<span slot="description">${description}</span>` : nothing}
    ${control}</ha-settings-row>` : html`<div class="mha-native-setting"><div>${label}
      ${description ? html`<small>${description}</small>` : nothing}</div>${control}</div>`;
}

export type AlertType = "info" | "warning" | "error" | "success";
export function alert(ui: NativeCompatibility, content: Content, type: AlertType = "info"): TemplateResult {
  return ui.available("ha-alert") ? html`<ha-alert .alertType=${type}>${content}</ha-alert>` :
    html`<div role=${type === "error" || type === "warning" ? "alert" : "status"}>${content}</div>`;
}

export function expansion(ui: NativeCompatibility, title: string, content: Content, expanded: boolean, changed: (open:boolean)=>void): TemplateResult {
  return ui.available("ha-expansion-panel") ? html`<ha-expansion-panel .header=${title} .expanded=${live(expanded)}
    @expanded-changed=${(event:Event)=>{const next=(event.currentTarget as HTMLElement & {expanded:boolean}).expanded;
      if(typeof next==="boolean" && next!==expanded) changed(next);}}>${content}</ha-expansion-panel>` :
    html`<details .open=${live(expanded)} @toggle=${(event:Event)=>{const next=(event.currentTarget as HTMLDetailsElement).open;
      if(next!==expanded) changed(next);}}><summary>${title}</summary>${content}</details>`;
}

/** Native dialogs are controlled by the owning view. Fallback stays inline so
 * it never pretends to be a modal without focus trapping or inert siblings. */
export function dialog(ui: NativeCompatibility, title: string, content: Content, open: boolean, close: ()=>void, actions?: Content): TemplateResult {
  if(ui.available("ha-dialog")) return html`<ha-dialog .headerTitle=${title} .open=${live(open)}
    @closed=${()=>{if(open) close();}}>${content}${actions?html`<div slot="footer" class="mha-dialog-actions">${actions}</div>`:nothing}</ha-dialog>`;
  return open ? html`<section role="region" aria-label=${title}><h2>${title}</h2>${content}
    <div class="mha-dialog-actions">${actions??html`<button type="button" @click=${close}>${t("ui.close")}</button>`}</div></section>` : html``;
}
