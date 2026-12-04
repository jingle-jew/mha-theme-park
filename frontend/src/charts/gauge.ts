import type { Hass, HassState } from "../ha";
import type { Values } from "../registry";
import { acrossShadow } from "../adapters/shadow";
import { drawGauge, gaugeAvailable, gaugeMotionStyles, gaugeStyles, type GaugeData, type GaugeStyle } from "./gauge-geometry";

interface NativeGauge extends HTMLElement {
  value?: number | string;
  min?: number;
  max?: number;
  needle?: boolean;
  levels?: { level: number; stroke: string }[];
  label?: string;
  updateComplete?: Promise<boolean>;
}
interface GaugeCard extends HTMLElement {
  _config?: { entity?: string; attribute?: string; unit?: string };
  _stateObj?: HassState;
}

export class GaugeEffect {
  #observer?: MutationObserver;
  #style?: HTMLStyleElement;
  #svg?: SVGSVGElement;
  #fingerprint = "";
  #queued = false;
  #disposed = false;
  #settings: Values = {};
  #hass?: Hass;

  constructor(private native: NativeGauge, private changed: () => void) {
    this.#mount();
    void native.updateComplete?.then(() => this.#mount()).catch(() => undefined);
  }

  #mount(): void {
    if (this.#disposed) return;
    const root = this.native.shadowRoot;
    if (!root || this.#observer) return;
    this.#observer = new MutationObserver((records) => {
      if (this.#queued || !records.some((record) =>
        record.target instanceof Element ? !record.target.closest("[data-mha-owned]") : true,
      )) return;
      this.#queued = true;
      queueMicrotask(() => {
        this.#queued = false;
        if (this.#disposed) return;
        this.#render();
        this.changed();
      });
    });
    this.#observer.observe(root, { attributes: true, attributeFilter: ["d", "style", "stroke-dasharray", "viewBox"], childList: true, subtree: true, characterData: true });
    this.#render();
  }

  apply(values: Values, hass: Hass): boolean {
    this.#settings = values;
    this.#hass = hass;
    return this.#render();
  }

  #render(): boolean {
    const style = this.#settings["gauge.style"] as GaugeStyle | undefined;
    const color = this.#settings["gauge.color"];
    const motion = this.#settings["gauge.animate"];
    const gauge = this.native;
    const root = gauge.shadowRoot;
    const card = acrossShadow(gauge, "hui-gauge-card") as GaugeCard | null;
    const config = card?._config;
    const entity = card?._stateObj ?? (config?.entity ? this.#hass?.states[config.entity] : undefined);
    if (!root?.querySelector("svg.gauge") || !card || !entity || ["unknown", "unavailable"].includes(entity.state)) {
      this.#clear();
      return false;
    }
    const data: GaugeData = {
      value: gauge.value === undefined || gauge.value === "" ? NaN : Number(gauge.value),
      min: Number(gauge.min),
      max: Number(gauge.max),
      unit: config?.unit ?? (typeof entity.attributes.unit_of_measurement === "string" ? entity.attributes.unit_of_measurement : gauge.label),
      deviceClass: !config?.attribute && typeof entity.attributes.device_class === "string" ? entity.attributes.device_class : undefined,
      levels: gauge.levels,
      needle: gauge.needle,
    };
    const custom = style && gaugeStyles.includes(style) && gaugeAvailable(style, data);
    const fingerprint = JSON.stringify([style, color, motion, data]);
    if (fingerprint === this.#fingerprint && this.#style?.isConnected) return !!custom || typeof color === "string" || motion !== undefined;
    this.#clear();
    this.#fingerprint = fingerprint;
    if (!custom && style && style !== ("native" as GaugeStyle)) return false;
    if (custom || typeof color === "string" || motion !== undefined) {
      this.#style = document.createElement("style");
      this.#style.dataset.mhaOwned = "";
      this.#style.textContent = [
        custom ? "svg.gauge:not([data-mha-owned]){visibility:hidden}[data-mha-gauge]{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}" : "",
        typeof color === "string" ? `:host{--gauge-color:${color}!important}` : "",
        motion === false ? ".value,.needle{transition:none!important}" : "",
        custom && motion === true ? gaugeMotionStyles : "",
      ].join("\n");
      if (custom) {
        this.#svg = drawGauge(style, data, typeof color === "string" ? color : "var(--gauge-color,var(--primary-color))", motion === true);
        this.#svg.setAttribute("data-mha-owned", "");
        root.append(this.#svg);
      }
      root.append(this.#style);
      return true;
    }
    return false;
  }

  #clear(): void {
    this.#style?.remove();
    this.#svg?.remove();
    this.#style = undefined;
    this.#svg = undefined;
    this.#fingerprint = "";
  }

  dispose(): void {
    this.#disposed = true;
    this.#observer?.disconnect();
    this.#clear();
  }
}
