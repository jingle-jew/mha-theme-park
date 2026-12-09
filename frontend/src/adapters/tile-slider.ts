import type { Value } from "../registry";
import { isTileSlider } from "./shadow";

// HA exposes the visual fraction on its container, including during a drag.
// Match its start/end and RTL rules so the active track stays on the same side.
const supported = ":host(:not([vertical], [disabled]))";
const control = '#slider[role="slider"]';
const slider = `${supported} .container[style*="--value"] > ${control}`;

const material = (brightness: boolean) => {
  // Off lights may omit aria-valuenow or retain their last brightness.
  // Other controls can legitimately have a value without a native handle.
  const inactive = brightness ? `${supported} .container:not(.pressed) > ${control}:not(:has(> .slider-track-bar.show-handle))` : "";
  const idleTrack = [`${slider}:not([aria-valuenow])`, inactive].filter(Boolean).map(selector => `${selector} > .slider-track-background`).join(",");
  const idleBar = [`${slider}:not([aria-valuenow])`, inactive].filter(Boolean).map(selector => `${selector} > .slider-track-bar`).join(",");
  const idleHandle = [`${slider}:not([aria-valuenow])`, inactive].filter(Boolean).map(selector => `${selector}::before`).join(",");
  return `
@media (forced-colors: none) {
  ${slider} {
    /* Only the tracks have rounded ends; the full-height handle must not
       be clipped by the native slider container at either endpoint. */
    overflow: visible;
    --mha-slider-position: clamp(2px, calc(var(--value) * 100%), calc(100% - 2px));
    --mha-slider-before: min(100%, calc(100% - var(--mha-slider-position) + 8px));
    --mha-slider-after: min(100%, calc(var(--mha-slider-position) + 8px));
    --mha-slider-active-left: 0px;
    --mha-slider-active-right: var(--mha-slider-before);
    --mha-slider-inactive-left: var(--mha-slider-after);
    --mha-slider-inactive-right: 0px;
    --mha-slider-active-radius: 8px 2px 2px 8px;
    --mha-slider-inactive-radius: 2px 8px 8px 2px;
    --mha-slider-stop: right 6px center;
    --mha-slider-inactive: color-mix(in srgb, var(--control-slider-color) 25%, var(--ha-card-background, var(--card-background-color)));
    --mha-slider-handle-width: 4px;
  }
  ${slider}:is(:dir(ltr):has(> .slider-track-bar.end), :dir(rtl)) {
    --mha-slider-active-left: var(--mha-slider-after);
    --mha-slider-active-right: 0px;
    --mha-slider-inactive-left: 0px;
    --mha-slider-inactive-right: var(--mha-slider-before);
    --mha-slider-active-radius: 2px 8px 8px 2px;
    --mha-slider-inactive-radius: 8px 2px 2px 8px;
    --mha-slider-stop: left 6px center;
  }
  ${supported} .container.pressed > ${control},
  ${slider}:focus-visible {
    --mha-slider-handle-width: 2px;
  }
  ${slider} > :is(.slider-track-background, .slider-track-bar) {
    top: 50%;
    bottom: auto;
    height: 16px;
    width: auto;
    transform: translateY(-50%);
    transition: none;
    will-change: auto;
  }
  ${slider} > .slider-track-bar {
    left: var(--mha-slider-active-left);
    right: var(--mha-slider-active-right);
    border-radius: var(--mha-slider-active-radius);
  }
  ${slider} > .slider-track-background {
    left: var(--mha-slider-inactive-left);
    right: var(--mha-slider-inactive-right);
    border-radius: var(--mha-slider-inactive-radius);
    background: radial-gradient(circle, var(--control-slider-color) 1.5px, transparent 2px)
      var(--mha-slider-stop) / 4px 4px no-repeat var(--mha-slider-inactive);
    opacity: 1;
  }
  ${slider} > .slider-track-bar::after,
  ${slider}::after {
    content: none;
  }
  ${slider}::before {
    content: "";
    position: absolute;
    pointer-events: none;
    left: var(--mha-slider-position);
    top: 50%;
    width: var(--mha-slider-handle-width);
    height: min(44px, 100%);
    transform: translate(-50%, -50%);
    border-radius: 999px;
    background: var(--control-slider-color);
  }
  ${idleTrack} {
    left: 0;
    right: 0;
    border-radius: 8px;
    background: color-mix(in srgb, var(--disabled-color) 20%, var(--ha-card-background, var(--card-background-color)));
  }
  ${idleBar} { visibility: hidden; }
  ${idleHandle} { content: none; }
  ${slider} ~ .tooltip:is(.top, .bottom) {
    left: clamp(2px, calc(var(--value) * 100%), calc(100% - 2px));
  }
}
`;
};

export function tileSliderRules(root: ShadowRoot, style: Value | undefined): string {
  if (!isTileSlider(root.host)) return "";
  return tileSliderVariantRules(root,style,(root.host.getRootNode() as ShadowRoot).host?.localName === "hui-light-brightness-card-feature");
}

/** Reuse the exact native track rules in the isolated, entity-free editor demo. */
export function tileSliderVariantRules(root:ShadowRoot, style:Value|undefined, brightness=false):string {
  if (style === "oneui") return `
    :host { --control-slider-border-radius: 999px !important; }
    #slider > .slider-track-bar { border-radius: 999px; }
  `;
  if (style !== "material" || root.host.querySelector(':scope > [slot="background"]')) return "";
  return root.querySelector("#slider > .slider-track-background") &&
    root.querySelector("#slider > .slider-track-bar:is(.start, .end)") ? material(brightness) : "";
}
