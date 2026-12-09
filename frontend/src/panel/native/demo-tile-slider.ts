import { LitElement, css, html, type PropertyValues } from "lit";
import { live } from "lit/directives/live.js";
import { styleMap } from "lit/directives/style-map.js";
import { tileSliderVariantRules } from "../../adapters/tile-slider";

/** Local demonstration only. HA lazily registers its tile slider; on a cold
 * editor visit the accessible range fallback uses the same track contract
 * and variant rules, without importing private, hashed frontend chunks. */
export class DemoTileSlider extends LitElement {
  static properties={value:{type:Number},variant:{type:String},label:{type:String},changed:{attribute:false}};
  declare value:number;
  declare variant:string;
  declare label:string;
  declare changed:(value:number)=>void;
  constructor(){super();this.value=65;this.variant="native";this.label="";this.changed=()=>{};}
  #native=false;
  connectedCallback(){super.connectedCallback();this.#native=!!customElements.get("ha-control-slider");}
  static styles=css`
    :host{display:block;height:40px;min-width:0;--control-slider-color:var(--primary-color);--control-slider-border-radius:var(--ha-border-radius-md,12px)}
    ha-control-slider{display:block;height:40px}
    .container{position:relative;height:40px;width:100%;}
    #slider{position:relative;width:100%;height:100%;border-radius:var(--control-slider-border-radius);overflow:hidden;transform:translateZ(0);}
    .slider-track-background,.slider-track-bar{position:absolute;top:0;bottom:0;left:0;right:0;pointer-events:none;border-radius:var(--control-slider-border-radius);background:var(--control-slider-color);}
    .slider-track-background{opacity:.2;}
    .slider-track-bar{right:calc((1 - var(--value))*100%);}
    :host(:dir(rtl)) .slider-track-bar{left:calc((1 - var(--value))*100%);right:0;}
    .range{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;}
    .container:focus-within{outline:2px solid var(--primary-color);outline-offset:2px;border-radius:var(--control-slider-border-radius);}
  `;
  render(){
    const update=(value:number)=>{if(Number.isFinite(value)){this.changed(Math.max(0,Math.min(100,value)));}};
    return this.#native?html`<ha-control-slider .value=${this.value} .min=${0} .max=${100} .label=${this.label} .showHandle=${true} @value-changed=${(e:CustomEvent<{value:number}>)=>update(e.detail.value)}></ha-control-slider>`:
      html`<div class="container" style=${styleMap({"--value":String(this.value/100)})}>
        <div id="slider" role="slider" aria-hidden="true" aria-valuenow=${this.value}><div class="slider-track-background"></div><div class="slider-track-bar start show-handle"></div></div>
        <input id="demo-tile-slider" class="range" type="range" min="0" max="100" aria-label=${this.label} .value=${live(String(this.value))} @input=${(e:Event)=>update((e.currentTarget as HTMLInputElement).valueAsNumber)}>
      </div>`;
  }
  protected updated(_changed:PropertyValues){
    const variant=this.variant;
    const native=this.renderRoot.querySelector("ha-control-slider") as (HTMLElement & {updateComplete?:Promise<unknown>})|null;
    const apply=(root:ShadowRoot)=>{
      const rules=tileSliderVariantRules(root,variant);
      let style=root.querySelector<HTMLStyleElement>("style[data-mha-demo-slider]");
      if(!rules){style?.remove();return;}
      if(!style){style=document.createElement("style");style.dataset.mhaDemoSlider="";style.dataset.mhaOwned="";root.append(style);}
      if(style.textContent!==rules)style.textContent=rules;
    };
    if(native){void Promise.resolve(native.updateComplete).then(()=>{if(this.isConnected&&this.variant===variant&&native.isConnected&&native.shadowRoot)apply(native.shadowRoot);});}
    else if(this.renderRoot instanceof ShadowRoot)apply(this.renderRoot);
  }
}
if(!customElements.get("mha-demo-tile-slider"))customElements.define("mha-demo-tile-slider",DemoTileSlider);
