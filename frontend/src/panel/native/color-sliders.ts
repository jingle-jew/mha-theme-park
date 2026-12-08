import { t, onLanguageChange } from "../../i18n";
import {html, LitElement, css, nothing} from "lit";
import {styleMap} from "lit/directives/style-map.js";
import {hslToRgb,rgbToHsl,formatHexColor,type Hsl} from "./color-editor";
import type {Rgb} from "./controls";

/** Two chromatic controls preserve the saturation of the selected color.
 * Keep latent hue/saturation when a tone temporarily reaches black or white. */
export class MhaColorSliders extends LitElement {
  static properties={rgb:{attribute:false},alpha:{type:Number},opaque:{type:Boolean}};
  declare rgb:Rgb;
  declare alpha:number;
  declare opaque:boolean;
  #hsl:Hsl=[0,0,0];
  #last="";
  #languageOff?:()=>void;
  connectedCallback(){super.connectedCallback();this.#languageOff=onLanguageChange(()=>this.requestUpdate());}
  disconnectedCallback(){this.#languageOff?.();super.disconnectedCallback();}
  constructor(){super();this.rgb=[0,0,0];this.alpha=255;this.opaque=false;}
  #sync(){
    const key=this.rgb.join(",");
    if(key!==this.#last){this.#hsl=rgbToHsl(this.rgb);this.#last=key;}
  }
  #change(hsl:Hsl){
    this.#hsl=hsl;
    const rgb=hslToRgb(hsl);
    this.#last=rgb.join(",");
    this.rgb=rgb;
    this.requestUpdate();
    this.dispatchEvent(new CustomEvent("color-changed",{detail:{value:rgb},bubbles:true,composed:true}));
  }
  #hue(value:number){
    const [,s,l]=this.#hsl;
    this.#change([value%360,s||1,l===0||l===1?.5:l]);
  }
  #opacity(value:number){
    this.alpha=Math.round(value*255/100);
    this.dispatchEvent(new CustomEvent("alpha-changed",{detail:{value:this.alpha},bubbles:true,composed:true}));
  }
  #range(id:string,label:string,value:number,max:number,suffix:string,gradient:string,thumb:string,changed:(value:number)=>void){
    return html`<label class="color-range" for=${id}>
      <span class="range-label"><span>${label}</span><output>${Math.round(value)}${suffix}</output></span>
      <input id=${id} type="range" min="0" max=${max} step="1" .value=${String(Math.round(value))}
        aria-label=${label} style=${styleMap({"--gradient":gradient,"--thumb":thumb})}
        @input=${(e:Event)=>changed((e.currentTarget as HTMLInputElement).valueAsNumber)}>
    </label>`;
  }
  render(){
    this.#sync();
    const [h,s,l]=this.#hsl;
    const color=formatHexColor(this.rgb,255);
    const midpoint=formatHexColor(hslToRgb([h,s,.5]),255);
    return html`
      ${this.#range("advanced-color-hue",t("ui.color"),h,360,"°","linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)",`hsl(${h} 100% 50%)`,v=>this.#hue(v))}
      ${this.#range("advanced-color-tone",t("ui.tone"),l*100,100," %",`linear-gradient(90deg,#000,${midpoint},#fff)`,color,v=>this.#change([h,s,v/100]))}
      ${this.opaque?nothing:this.#range("advanced-color-alpha",t("ui.opacity"),this.alpha*100/255,100," %",`linear-gradient(90deg,transparent,${color}),repeating-conic-gradient(#aaa 0% 25%,#eee 0% 50%) 0 0/12px 12px`,formatHexColor(this.rgb,this.alpha),v=>this.#opacity(v))}
    `;
  }
  static styles=css`
    :host{display:grid;gap:12px;min-width:0;width:100%}
    .color-range{display:grid;gap:6px;min-width:0}
    .range-label{display:flex;justify-content:space-between;gap:8px;font-size:var(--ha-font-size-s,13px)}
    output{font-variant-numeric:tabular-nums}
    input[type=range]{appearance:none;-webkit-appearance:none;direction:ltr;width:100%;height:32px;margin:0;background:transparent;cursor:pointer;touch-action:pan-y;border-radius:8px}
    input[type=range]::-webkit-slider-runnable-track{height:16px;border-radius:999px;background:var(--gradient);border:1px solid color-mix(in srgb,var(--primary-text-color) 16%,transparent)}
    input[type=range]::-moz-range-track{height:16px;border-radius:999px;background:var(--gradient);border:1px solid color-mix(in srgb,var(--primary-text-color) 16%,transparent)}
    input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;margin-top:-4px;border:3px solid white;border-radius:50%;background:var(--thumb);box-shadow:0 0 0 1px #0008,0 1px 4px #0005}
    input[type=range]::-moz-range-thumb{width:16px;height:16px;border:3px solid white;border-radius:50%;background:var(--thumb);box-shadow:0 0 0 1px #0008,0 1px 4px #0005}
    input[type=range]:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
  `;
}
if(!customElements.get("mha-color-sliders"))customElements.define("mha-color-sliders",MhaColorSliders);
