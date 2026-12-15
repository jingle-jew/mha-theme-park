import { html, nothing, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { t } from "../i18n";
import { wallpaperSize } from "../adapters/page-background";
import { framing, dragPosition } from "../wallpaper";
import { imageUrl, makeBackground, type Values } from "../registry";
import { cardSurfaceProperties } from "../adapters/styles";
import type { NativeCompatibility } from "./native/compatibility";
import { button, input, slider, toggle } from "./native/controls";
import "./native/demo-tile-slider";

/** Demonstrations have no Hass entity, action handler, service call or preference setter. */
export interface DemoState { level:number; checked:boolean; text:string }
export function cardsPreview(ui:NativeCompatibility, values:Values, level:number, changed:(value:number)=>void, content?:TemplateResult) {
  const paint = cardSurfaceProperties(values);
  const surface = (tile:boolean) => styleMap({...paint,
    "--ha-card-border-radius": typeof values[tile?"shape.tiles":"shape.cards"] === "string" ? String(values[tile?"shape.tiles":"shape.cards"]) : undefined,
    ...(ui.available("ha-card")?{}:{"background-color":paint["background-color"]??"var(--ha-card-background,var(--card-background-color))",
      "border-color":paint["--ha-card-border-color"]??"var(--divider-color)","border-width":paint["--ha-card-border-width"]??"1px"}),
  });
  const metric=content??html`<div class="demo-metric"><ha-icon .icon=${"mdi:thermometer"}></ha-icon><div><small>${t("ui.temperature")}</small><strong>21,5 °C</strong></div></div>`;
  const feature=html`<mha-demo-tile-slider .value=${level} .variant=${String(values["tiles.slider"]??"native")} .label=${t("ui.demo_value_valeur_de_demonstration")} .changed=${changed}></mha-demo-tile-slider>`;
  const nativeTile=["ha-tile-container","ha-tile-icon","ha-tile-info"].every(tag=>!!customElements.get(tag));
  const tile= nativeTile?html`<ha-tile-container .interactive=${false}><ha-tile-icon slot="icon" .icon=${"mdi:lightbulb"}></ha-tile-icon><ha-tile-info slot="info" .primary=${t("ui.lights")} .secondary=${level+" %"}></ha-tile-info><div slot="features" class="demo-tile-feature">${feature}</div></ha-tile-container>`:
    html`<div class="demo-tile-row"><ha-icon .icon=${"mdi:lightbulb"}></ha-icon><div><strong>${t("ui.lights")}</strong><small>${level} %</small></div></div><div class="demo-tile-feature">${feature}</div>`;
  return html`<div class="contextual-demo card-demo" data-preview="cards" aria-label=${t("ui.preview")}>
    <div class="demo-example"><small>${t("ui.demo_card")}</small>${ui.available("ha-card")?html`<ha-card class="demo-card" style=${surface(false)}>${metric}</ha-card>`:html`<div class="demo-card demo-fallback-card" style=${surface(false)}>${metric}</div>`}</div>
    <div class="demo-example"><small>${t("ui.demo_tile")}</small>${ui.available("ha-card")?html`<ha-card class="demo-card demo-tile" style=${surface(true)}>${tile}</ha-card>`:html`<div class="demo-card demo-tile demo-fallback-card" style=${surface(true)}>${tile}</div>`}</div>
  </div>`;
}

export function controlsPreview(ui:NativeCompatibility,state:DemoState,change:(state:Partial<DemoState>)=>void, compact=false) {
  const label=t("ui.demo_value_valeur_de_demonstration");
  return html`<div class=${compact?"shape-controls":"contextual-demo controls-demo"} data-preview=${compact?"shapes":"controls"} aria-label=${t("ui.preview")}>
    <div class="demo-controls-row">
      ${button(ui,t("ui.demo_button"),()=>change({checked:!state.checked}),false,true)}
      ${customElements.get("ha-assist-chip")?html`<ha-assist-chip .label=${t("ui.demo_chip")} .active=${state.checked} @click=${()=>change({checked:!state.checked})}></ha-assist-chip>`:button(ui,t("ui.demo_chip"),()=>change({checked:!state.checked}))}
      ${customElements.get("ha-badge")?html`<ha-badge><ha-icon slot="icon" .icon=${"mdi:thermometer"}></ha-icon>${state.level}%</ha-badge>`:html`<span class="demo-badge">${state.level}%</span>`}
      ${compact?nothing:toggle(ui,{id:"demo-control-switch",label:t("ui.demo_switch"),value:state.checked,changed:checked=>change({checked})})}
    </div>
    ${compact?nothing:slider(ui,{id:"demo-control-slider",label,min:0,max:100,value:state.level,changed:level=>change({level})})}
    ${input(ui,{id:compact?"shape-control-input":"demo-control-input",label:t("ui.demo_field"),placeholder:t("ui.demo_field"),value:state.text,changed:text=>change({text})})}
  </div>`;
}

type Move = (key:"background.positionX"|"background.positionY", value:number)=>void;

function startDrag(event:PointerEvent, frame:ReturnType<typeof framing>, move:Move) {
  if(!event.isPrimary || event.button!==0)return;
  const box=event.currentTarget as HTMLElement;
  const image=box.querySelector("img");
  if(!image?.naturalWidth || !image.naturalHeight)return;
  const {width,height}=box.getBoundingClientRect();
  const scale=(frame.fit==="cover"?Math.max:Math.min)(width/image.naturalWidth,height/image.naturalHeight)*frame.zoom;
  const dx=width-image.naturalWidth*scale, dy=height-image.naturalHeight*scale;
  let lastX=frame.x,lastY=frame.y;
  const drag=(next:PointerEvent)=>{
    if(next.pointerId!==event.pointerId)return;
    const x=dragPosition(frame.x,next.clientX-event.clientX,dx);
    const y=dragPosition(frame.y,next.clientY-event.clientY,dy);
    if(x!==lastX)move("background.positionX",lastX=x);
    if(y!==lastY)move("background.positionY",lastY=y);
  };
  box.setPointerCapture(event.pointerId);
  box.addEventListener("pointermove",drag);
  box.addEventListener("lostpointercapture",()=>box.removeEventListener("pointermove",drag),{once:true});
}

export function backgroundPreview(editor:Element, values:Values, move:Move) {
  const bg=makeBackground(values["background.kind"],values["background.color"],values["background.end"],values["background.image"],values["background.angle"]);
  const blur=Math.max(0,parseFloat(String(values["background.blur"]??0))||0);
  const dim=Math.max(0,Math.min(95,Number(values["background.dim"]??0)||0));
  const source=values["background.image"];
  if(values["background.kind"]==="image" && imageUrl(source)){
    const frame=framing(values);
    const {width,height}=wallpaperSize(editor);
    const ratio=width/height;
    return html`<div class="wallpaper-editor background-demo" data-preview="background" role="img"
      aria-label=${t("ui.background")} @pointerdown=${(e:PointerEvent)=>startDrag(e,frame,move)}
      style=${styleMap({aspectRatio:String(ratio),width:`min(100%, ${320*ratio}px)`})}>
      <img src=${source} alt="" draggable="false" style=${styleMap({
        objectFit:frame.fit,objectPosition:frame.position,transformOrigin:frame.position,
        transform:`scale(${frame.zoom})`,filter:`blur(calc(100cqw * ${blur/(width*frame.zoom)}))`
      })}>
      <div class="demo-background-veil" style=${styleMap({backgroundColor:`rgb(0 0 0 / ${dim}%)`})}></div>
    </div><small class="wallpaper-help">${t("ui.wallpaper_drag")}</small>`;
  }
  return html`<div class="contextual-demo background-demo" data-preview="background" role="img" aria-label=${t("ui.background")}>
    <div class="demo-background-layer" style=${styleMap({background:bg??"var(--lovelace-background,var(--primary-background-color))",filter:`blur(${blur}px)`,inset:`-${Math.ceil(blur*3)}px`})}></div>
    <div class="demo-background-veil" style=${styleMap({backgroundColor:`rgb(0 0 0 / ${dim}%)`})}></div>
  </div>`;
}

export function palettePreview(values:Values) {
  const keys=["primary","accent","background","secondaryBackground","card","text"];
  const fallback=["primary-color","accent-color","primary-background-color","secondary-background-color","card-background-color","primary-text-color"];
  return html`<div class="active-palette-demo" data-preview="palette" aria-label=${t("ui.active_palette")}><small>${t("ui.active_palette")}</small><div class="palette-demo-swatches">${keys.map((key,i)=>html`<span data-palette-role=${key} style=${styleMap({backgroundColor:String(values["palette."+key]??`var(--${fallback[i]})`)})}></span>`)}</div></div>`;
}
