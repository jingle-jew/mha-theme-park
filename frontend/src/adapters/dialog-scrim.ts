import { filterFunctions } from "./dialog-filter";
import { ShadowStyles } from "./shadow";

const cutoutSupported = CSS.supports("clip-path", 'path(evenodd, "M0 0H1V1H0Z")');

function radius(value: string, size: number): number {
  if (value.endsWith("%")) return parseFloat(value) * size / 100;
  return value.endsWith("px") ? parseFloat(value) : NaN;
}

function cutout(dialog: HTMLDialogElement, style: CSSStyleDeclaration): string | undefined {
  const { left, top, right, bottom, width, height } = dialog.getBoundingClientRect();
  if (!width || !height) return undefined;
  const corner = (value: string) => {
    const [horizontal = "", vertical = horizontal] = value.split(" ");
    return { x: radius(horizontal, width), y: radius(vertical, height) };
  };
  const a = corner(style.borderTopLeftRadius), b = corner(style.borderTopRightRadius);
  const c = corner(style.borderBottomRightRadius), d = corner(style.borderBottomLeftRadius);
  const corners = [a, b, c, d];
  if (corners.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) return undefined;
  const scale = Math.min(1, width / (a.x + b.x), width / (c.x + d.x),
    height / (a.y + d.y), height / (b.y + c.y));
  for (const point of corners) {
    point.x *= scale;
    point.y *= scale;
  }
  const { clientWidth, clientHeight } = document.documentElement;
  const outer = `M0 0H${clientWidth}V${clientHeight}H0Z`;
  const inner = `M${left + a.x} ${top}H${right - b.x}A${b.x} ${b.y} 0 0 1 ${right} ${top + b.y}` +
    `V${bottom - c.y}A${c.x} ${c.y} 0 0 1 ${right - c.x} ${bottom}` +
    `H${left + d.x}A${d.x} ${d.y} 0 0 1 ${left} ${bottom - d.y}` +
    `V${top + a.y}A${a.x} ${a.y} 0 0 1 ${left + a.x} ${top}Z`;
  return `path(evenodd, "${outer} ${inner}")`;
}

export class DialogScrims {
  #styles = new ShadowStyles();
  #dialogs = new Map<HTMLDialogElement, ShadowRoot>();
  #resize?: ResizeObserver;
  #events?: AbortController;
  #independentSurface = false;

  apply(hosts: ReadonlySet<HTMLElement>, enabled: boolean, independentSurface = false): void {
    this.#independentSurface = independentSurface;
    const current = new Map<HTMLDialogElement, ShadowRoot>();
    if (enabled && cutoutSupported) for (const host of hosts) {
      const parent = host.getRootNode();
      const root = host.shadowRoot;
      const dialog = root?.querySelector("dialog");
      if (parent instanceof ShadowRoot && parent.host.localName === "ha-dialog" && root && dialog) current.set(dialog, root);
    }
    if (current.size && !this.#resize) {
      this.#resize = new ResizeObserver(this.#refresh);
      this.#events = new AbortController();
      const options = { signal: this.#events.signal };
      window.addEventListener("resize", this.#refresh, options);
      window.visualViewport?.addEventListener("resize", this.#refresh, options);
    }
    for (const [dialog, root] of this.#dialogs) if (!current.has(dialog)) {
      this.#resize?.unobserve(dialog);
      root.host.removeEventListener("wa-after-show", this.#refresh);
      this.#styles.apply(root, "");
    }
    for (const [dialog, root] of current) if (!this.#dialogs.has(dialog)) {
      this.#resize?.observe(dialog, { box: "border-box" });
      root.host.addEventListener("wa-after-show", this.#refresh);
    }
    this.#dialogs = current;
    if (!current.size) {
      this.#resize?.disconnect();
      this.#resize = undefined;
      this.#events?.abort();
      this.#events = undefined;
    }
    this.#refresh();
  }

  #refresh = (): void => {
    for (const [dialog, root] of this.#dialogs) {
      let rules = "";
      if (dialog.matches(":modal")) {
        const backdrop = getComputedStyle(dialog, "::backdrop");
        const filters = filterFunctions(backdrop.backdropFilter);
        const remaining = filters.filter((part) => !part.startsWith("brightness("));
        const hasBrightness = filters.some((part) => part.startsWith("brightness(") &&
          part !== "brightness(1)" && part !== "brightness(100%)");
        const hasScrimEffect = hasBrightness || remaining.some(part => part !== "blur(0px)");
        // An explicitly configured surface owns its own blur radius. Do not
        // sample the already-filtered scrim or stack the scrim blur on it.
        if ((hasBrightness || (this.#independentSurface && hasScrimEffect)) && backdrop.backgroundColor === "rgba(0, 0, 0, 0)") {
          const surface = getComputedStyle(dialog);
          const clip = cutout(dialog, surface);
          if (clip) {
            // An inverse filter cannot recover a backdrop that was clamped or darkened to zero.
            rules = `dialog::backdrop{clip-path:${clip}!important}`;
            if (!this.#independentSurface && remaining.length) {
              const native = surface.getPropertyValue("--ha-dialog-surface-backdrop-filter").trim();
              if (native !== "none" && CSS.supports("backdrop-filter", native)) remaining.push(native);
              rules += `dialog{backdrop-filter:${remaining.join(" ")}!important}`;
            }
          }
        }
      }
      this.#styles.apply(root, rules);
    }
  };
}
