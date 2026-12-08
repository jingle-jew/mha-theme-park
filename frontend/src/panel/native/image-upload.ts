import { t } from "../../i18n";
import { LitElement, css, html, nothing } from "lit";
import { imageUrl } from "../../registry";
import type { Hass } from "../../ha";

export const imageAccept = "image/jpeg,image/png,image/gif";
export const imageLimit = 10 * 1024 * 1024;

export function imageFileError(file: Pick<File,"type"|"size">): string | undefined {
  if (!imageAccept.split(",").includes(file.type)) return t("ui.unsupported_format_choose_a_jpeg_png_or_gif_image");
  if (file.size === 0) return t("ui.the_file_is_empty");
  if (file.size >= imageLimit) return t("ui.the_image_exceeds_the_10_mb_limit");
}

export async function uploadImage(hass: Hass, file: File): Promise<string> {
  const error = imageFileError(file);
  if (error) throw Error(error);
  if (!hass.fetchWithAuth) throw Error(t("ui.native_ha_upload_is_unavailable"));
  const body = new FormData();
  body.append("file", file);
  const response = await hass.fetchWithAuth("/api/image/upload", {method:"POST",body});
  if (response.status === 413) throw Error(t("ui.the_image_exceeds_the_10_mb_limit"));
  if (response.status === 401 || response.status === 403) throw Error(t("ui.home_assistant_rejected_the_upload"));
  if (response.status === 404) throw Error(t("ui.the_home_assistant_image_service_is_unavailable"));
  if (!response.ok) throw Error(t("ui.upload_failed"));
  const data: unknown = await response.json();
  const id = data && typeof data === "object" && "id" in data ? data.id : undefined;
  if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) throw Error(t("ui.invalid_image_service_response"));
  return "/api/image/serve/" + id + "/original";
}

/** Native HA image storage, without a second library or image data in preferences. */
export class MhaImageUpload extends LitElement {
  static properties = {
    hass:{attribute:false}, value:{attribute:false}, inherited:{attribute:false},
    scope:{attribute:false}, changed:{attribute:false},
    busy:{state:true}, error:{state:true}, dragging:{state:true}, failedPreview:{state:true},
  };
  declare hass?: Hass;
  declare value: string;
  declare inherited: string;
  declare scope: string;
  declare changed?: (value:string|undefined, uploaded?:boolean)=>void;
  declare busy: boolean;
  declare error: string;
  declare dragging: boolean;
  declare failedPreview: string;
  constructor(){
    super();
    this.value="";this.inherited="";this.scope="";
    this.busy=false;this.error="";this.dragging=false;this.failedPreview="";
  }
  #request = 0;

  disconnectedCallback(){
    this.#request++;
    this.busy=false;
    super.disconnectedCallback();
  }
  async #upload(files: FileList | File[]){
    if(this.busy)return;
    this.dragging=false;
    this.error="";
    if(files.length!==1){if(files.length)this.error=t("ui.choose_a_single_image");return;}
    const file=files[0]!;
    const error=imageFileError(file);
    if(error){this.error=error;return;}
    if(!this.hass){this.error=t("ui.home_assistant_connection_unavailable");return;}
    const request=++this.#request, scope=this.scope, user=this.hass.user?.id;
    const current=()=>this.isConnected&&request===this.#request&&scope===this.scope&&user===this.hass?.user?.id;
    this.busy=true;
    try{
      const path=await uploadImage(this.hass,file);
      if(current())this.changed?.(path,true);
    }catch(error){
      if(current())this.error=error instanceof Error?error.message:t("ui.upload_failed");
    }finally{
      if(current())this.busy=false;
    }
  }
  #url(event:Event){
    const input=event.currentTarget as HTMLInputElement;
    const value=input.value.trim();
    if(value&&!imageUrl(value)){this.error=t("ui.invalid_url_use_a_local_path_or_an_https_url");return;}
    this.error="";
    this.changed?.(value||undefined);
  }
  render(){
    const source=imageUrl(this.value)?this.value:imageUrl(this.inherited)?this.inherited:"";
    return html`
      ${source?html`<div class="preview">
        ${this.failedPreview===source?html`<div class="missing">${t("ui.image_unavailable")}</div>`:html`<img src=${source} alt=${t("ui.image_preview")} @error=${()=>{this.failedPreview=source;}}>`}
        ${this.value?html`<button class="remove" type="button" ?disabled=${this.busy} @click=${()=>{this.error="";this.changed?.(undefined);}}>${t("ui.remove_image")}</button>`:nothing}
      </div>`:nothing}
      <div class="drop ${this.dragging?"dragging":""}" aria-busy=${this.busy}
        @dragover=${(e:DragEvent)=>{e.preventDefault();if(!this.busy)this.dragging=true;}}
        @dragleave=${()=>{this.dragging=false;}}
        @drop=${(e:DragEvent)=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)void this.#upload(e.dataTransfer.files);}}>
        <ha-icon .icon=${"mdi:image-plus"} aria-hidden="true"></ha-icon>
        <strong>${this.busy?t("ui.uploading"):source?t("ui.drop_a_new_image"):t("ui.drop_an_image_here")}</strong>
        <button type="button" class="choose" ?disabled=${this.busy} @click=${()=>this.renderRoot.querySelector<HTMLInputElement>("#file")?.click()}>
          ${source?t("ui.replace_image"):t("ui.choose_file")}
        </button>
        <input id="file" type="file" accept=${imageAccept} hidden ?disabled=${this.busy} @change=${(e:Event)=>{
          const input=e.currentTarget as HTMLInputElement;const files=Array.from(input.files??[]);input.value="";void this.#upload(files);
        }}>
        <small>${t("ui.jpeg_png_gif_maximum_10_mb")}</small>
      </div>
      <details><summary>${t("ui.use_a_url_instead")}</summary>
        <input type="text" aria-label=${t("ui.image_url")} .value=${this.value} placeholder="/local/image.jpg" ?disabled=${this.busy} @change=${this.#url}>
      </details>
      ${this.error?html`<div class="error" role="alert">${this.error}</div>`:nothing}
    `;
  }
  static styles=css`
    :host{display:grid;gap:8px;width:100%;min-width:0}
    .drop{display:grid;justify-items:center;gap:8px;padding:16px 12px;border:1px dashed var(--divider-color);border-radius:var(--ha-card-border-radius,12px);text-align:center}
    .drop.dragging{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 10%,transparent)}
    ha-icon{--mdc-icon-size:32px;color:var(--secondary-text-color)}
    small,summary{color:var(--secondary-text-color);font-size:var(--ha-font-size-s,12px)}
    button{font:inherit;cursor:pointer;border:none;border-radius:var(--ha-border-radius-pill,999px);padding:8px 16px}
    button:disabled{opacity:.5;cursor:default}
    .choose{background:var(--ha-color-fill-primary-normal-resting,var(--primary-color));color:var(--ha-color-on-primary-normal,var(--text-primary-color))}
    .remove{background:none;color:var(--error-color);justify-self:end}
    .preview{display:grid;gap:4px}
    img,.missing{width:100%;height:132px;object-fit:contain;background:var(--secondary-background-color);border-radius:var(--ha-border-radius-md,12px)}
    .missing{display:grid;place-items:center;color:var(--secondary-text-color)}
    summary{cursor:pointer;padding:4px 0}
    input[type=text]{box-sizing:border-box;width:100%;padding:10px;border:1px solid var(--divider-color);border-radius:var(--ha-border-radius-sm,8px);background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
    .error{color:var(--error-color);font-size:var(--ha-font-size-s,13px)}
    :focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
  `;
}
if(!customElements.get("mha-image-upload"))customElements.define("mha-image-upload",MhaImageUpload);
