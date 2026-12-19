import type { Values } from "../registry";
import { acrossShadow, ShadowStyles } from "./shadow";
import { usesFloatingHeaderBackground, detachedHeader } from "./header";

type ViewBackground = HTMLElement & { background?: string | { image?: unknown } };

const selector = ".header:where(:not(.edit-mode .header))";

function backdropRules(color: string, mixed: boolean): string {
  const shadow = mixed ? `${selector} { text-shadow: 0 1px 3px black, 0 0 4px black; }
    ${selector} ha-icon, ${selector} ha-svg-icon { filter: drop-shadow(0 1px 2px black); }` : "";
  return `
    ${selector} {
      color: ${color}!important;
      --app-header-text-color: ${color};
      --app-header-selection-bar-color: ${color};
      --ha-color-on-neutral-quiet: ${color};
    }
    ${selector} ha-tab-group { --ha-tab-active-text-color: ${color}!important; }
    ${shadow}`;
}

function imagePlacement(image: HTMLImageElement, style: CSSStyleDeclaration, box: DOMRect) {
  const { naturalWidth: iw, naturalHeight: ih } = image;
  if (!iw || !ih || !box.width || !box.height || style.backgroundRepeat !== "no-repeat") return;
  const size = style.backgroundSize;
  if (!["cover", "contain", "auto"].includes(size)) return;
  const scale = size === "auto" ? 1 : (size === "cover" ? Math.max : Math.min)(box.width / iw, box.height / ih);
  const width = iw * scale;
  const height = ih * scale;
  const x = parseFloat(style.backgroundPositionX) / 100;
  const y = parseFloat(style.backgroundPositionY) / 100;
  if (!style.backgroundPositionX.endsWith("%") || !style.backgroundPositionY.endsWith("%")) return;
  return [box.left + (box.width - width) * x, box.top + (box.height - height) * y, width, height] as const;
}

function sampleInk(background: ViewBackground, header: HTMLElement, image?: HTMLImageElement): string | undefined {
  const style = getComputedStyle(background);
  const box = header.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 8;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.fillStyle = style.getPropertyValue("--primary-background-color").trim();
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = Number(style.opacity);
  ctx.fillStyle = style.backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (image) {
    const placement = imagePlacement(image, style, background.getBoundingClientRect());
    if (!placement) return;
    ctx.scale(canvas.width / box.width, canvas.height / box.height);
    ctx.translate(-box.left, -box.top);
    ctx.drawImage(image, ...placement);
  } else if (style.backgroundImage !== "none") return;
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let min = 1, max = 0;
  const linear = (byte: number) => byte <= 10 ? byte / 3294.6 : ((byte / 255 + 0.055) / 1.055) ** 2.4;
  for (let i = 0; i < pixels.length; i += 4) {
    const luminance = 0.2126 * linear(pixels[i]!) + 0.7152 * linear(pixels[i + 1]!) + 0.0722 * linear(pixels[i + 2]!);
    min = Math.min(min, luminance);
    max = Math.max(max, luminance);
  }
  return min >= 0.175 ? "black" : max <= 0.183 ? "white" : undefined;
}

export class NativeBackgroundHeader {
  #styles = new ShadowStyles();
  #root?: ShadowRoot;
  #background?: ViewBackground;
  #header?: HTMLElement;
  #observer?: MutationObserver;
  #resize?: ResizeObserver;
  #image?: HTMLImageElement;
  #source = "";
  #frame = 0;

  apply(dashboard: HTMLElement | undefined, values: Values): void {
    // Sample wallpaper contrast only when the header actually exposes it.
    const eligible = values["header.opacity"] === 0 && detachedHeader(values) &&
      (values["header.sameAsPage"] === true || usesFloatingHeaderBackground(values)) && values["background.kind"] === undefined;
    const root = eligible ? dashboard?.shadowRoot : undefined;
    const background = root?.querySelector<ViewBackground>("hui-view-background");
    const header = root?.querySelector<HTMLElement>(selector);
    if (!root || !background || !header || !acrossShadow(root.host, "ha-panel-lovelace,ha-panel-home")) {
      this.clear();
      return;
    }
    if (root !== this.#root || background !== this.#background || header !== this.#header) {
      this.clear();
      this.#root = root;
      this.#background = background;
      this.#header = header;
      this.#observer = new MutationObserver(this.#schedule);
      this.#observer.observe(background, { attributes: true, attributeFilter: ["style", "fixed-background"] });
      this.#resize = new ResizeObserver(this.#schedule);
      this.#resize.observe(header);
      this.#resize.observe(background);
      window.addEventListener("scroll", this.#schedule, { passive: true });
    }
    this.#schedule();
  }

  #schedule = (): void => {
    if (!this.#frame) this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#paint();
    });
  };

  #paint(): void {
    const { background } = this.#background!;
    const native = typeof background === "string" ? background.trim() && background !== "none" : !!background?.image;
    if (!native) {
      this.#styles.apply(this.#root!, "");
      return;
    }
    const actual = getComputedStyle(this.#background!).backgroundImage;
    const source = /^url\(["']?(.*?)["']?\)$/.exec(actual)?.[1] ?? "";
    if (source !== this.#source) {
      this.#source = source;
      this.#image = undefined;
      if (source) {
        const url = new URL(source, location.href);
        if (url.origin === location.origin || url.protocol === "data:") {
          const image = new Image();
          this.#image = image;
          image.onload = this.#schedule;
          image.src = url.href;
        }
      }
    }
    let ink: string | undefined;
    try {
      if (!source || this.#image?.naturalWidth) ink = sampleInk(this.#background!, this.#header!, this.#image);
    } catch { /* Keep the header legible if pixels cannot be read. */ }
    this.#styles.apply(this.#root!, backdropRules(ink ?? "white", !ink));
  }

  clear(): void {
    if (!this.#root) return;
    this.#observer?.disconnect();
    this.#resize?.disconnect();
    window.removeEventListener("scroll", this.#schedule);
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    if (this.#image) this.#image.onload = null;
    this.#image = undefined;
    this.#source = "";
    this.#styles.prune();
    this.#root = this.#header = this.#background = undefined;
  }
}
