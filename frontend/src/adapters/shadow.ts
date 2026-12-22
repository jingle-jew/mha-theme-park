const privateTrees = new Set([
  "ha-chart-base", "ha-gauge", "ha-icon", "ha-icon-next", "ha-svg-icon", "ha-control-slider", "ha-state-icon",
  "ha-card", "ha-button", "ha-assist-chip", "ha-filter-chip", "ha-input-chip", "ha-chip", "ha-divider",
  "ha-tab-group-tab", "ha-list-item-button", "ha-menu-button", "ha-tooltip", "ha-ripple",
]);

export function acrossShadow(element: Element, match: string): Element | null {
  let node: Element | null = element;
  while (node) {
    const found = node.closest(match);
    if (found) return found;
    const root = node.getRootNode();
    node = root instanceof ShadowRoot ? root.host : null;
  }
  return null;
}

export function isTileSlider(element: Element): boolean {
  if (element.localName !== "ha-control-slider") return false;
  const root = element.getRootNode();
  return root instanceof ShadowRoot && /^hui-.+-card-feature$/.test(root.host.localName) &&
    !!acrossShadow(root.host, "hui-card-features") && !!acrossShadow(root.host, "hui-tile-card");
}

/** Discover inserted subtrees and release observers when their hosts are removed. */
export class ShadowWatch {
  readonly roots = new Map<ShadowRoot, MutationObserver>();
  readonly dirty = new Set<ShadowRoot>();
  readonly elements = new Map<string, Set<HTMLElement>>();
  #pending = new WeakSet<HTMLElement>();
  #frame = 0;
  #closed = false;

  constructor(private tags: ReadonlySet<string>, private changed: () => void,
    private opened?: (root: ShadowRoot) => void) {}

  start(host: HTMLElement): void {
    this.#open(host);
    this.#schedule();
  }

  of(tag: string): Set<HTMLElement> {
    return this.elements.get(tag) ?? new Set();
  }

  #schedule(): void {
    if (this.#closed || this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      for (const [root, observer] of this.roots) {
        if (root.host.isConnected) continue;
        observer.disconnect();
        this.roots.delete(root);
        this.dirty.delete(root);
      }
      for (const elements of this.elements.values()) {
        for (const element of elements) if (!element.isConnected) elements.delete(element);
      }
      this.changed();
    });
  }

  #scan(container: Element | ShadowRoot): void {
    if (container instanceof HTMLElement) this.#inspect(container);
    // Native custom elements are the only entries that can own these shadow roots.
    for (const child of container.querySelectorAll("*")) {
      if (child instanceof HTMLElement && child.localName.includes("-")) this.#inspect(child);
    }
  }

  #inspect(element: HTMLElement): void {
    if (element.closest("[data-mha-owned]")) return;
    if (this.tags.has(element.localName)) {
      const elements = this.of(element.localName);
      elements.add(element);
      this.elements.set(element.localName, elements);
    }
    this.#open(element);
  }

  #open(element: HTMLElement): void {
    if (this.#closed || (privateTrees.has(element.localName) && !isTileSlider(element))) return;
    const root = element.shadowRoot;
    if (root) {
      if (this.roots.has(root)) return;
      const observer = new MutationObserver((mutations) => {
        let changed = false;
        for (const mutation of mutations) {
          if (mutation.type === "attributes" && mutation.target instanceof HTMLElement && mutation.target.matches(".image")) {
            changed = true;
            continue;
          }
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement && !node.matches("[data-mha-owned]")) {
              this.#scan(node);
              changed = true;
            }
          }
          for (const node of mutation.removedNodes) {
            if (node instanceof HTMLElement && !node.matches("[data-mha-owned]")) changed = true;
          }
        }
        if (changed) {
          this.dirty.add(root);
          this.opened?.(root);
          this.#schedule();
        }
      });
      observer.observe(root, { childList: true, subtree: true,
        ...(root.host.localName === "ha-media-browser-thumbnail" ? { attributes: true, attributeFilter: ["class", "style"] } : {}) });
      this.roots.set(root, observer);
      this.dirty.add(root);
      this.opened?.(root);
      this.#scan(root);
      return;
    }
    // A custom panel entry point can register after HA mounts its host.
    if (!this.tags.has(element.localName) && !element.localName.startsWith("hui-") &&
      !element.localName.startsWith("ha-") && !element.localName.startsWith("mha-theme-park-") &&
      element.localName !== "home-assistant" && element.parentElement?.localName !== "ha-panel-custom") return;
    if (this.#pending.has(element)) return;
    this.#pending.add(element);
    const ref = new WeakRef(element);
    const watcher = new WeakRef(this);
    void customElements.whenDefined(element.localName).then(async () => {
      const target = ref.deref() as (HTMLElement & { updateComplete?: Promise<boolean> }) | undefined;
      if (!target?.isConnected) return;
      await target.updateComplete;
      const watch = watcher.deref();
      if (watch && !watch.#closed && target.shadowRoot && !watch.roots.has(target.shadowRoot)) {
        watch.#open(target);
        watch.#schedule();
      }
    }).catch(() => undefined);
  }

  dispose(): void {
    this.#closed = true;
    cancelAnimationFrame(this.#frame);
    for (const observer of this.roots.values()) observer.disconnect();
    this.roots.clear();
    this.dirty.clear();
    this.elements.clear();
  }
}

export class ShadowStyles {
  #styles = new Map<ShadowRoot, HTMLStyleElement>();

  apply(root: ShadowRoot, rules: string): void {
    let style = this.#styles.get(root);
    if (!rules) {
      style?.remove();
      this.#styles.delete(root);
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.dataset.mhaOwned = "";
      style.dataset.mha = "shadow";
      this.#styles.set(root, style);
    }
    if (style.textContent !== rules) style.textContent = rules;
    if (style.parentNode !== root) root.append(style);
  }

  prune(roots?: ReadonlyMap<ShadowRoot, unknown>): void {
    for (const root of this.#styles.keys()) if (!roots?.has(root)) this.apply(root, "");
  }
}
