import type { PreferenceMap } from "../registry";

export class Icons {
  #active = new Map<HTMLElement, HTMLElement & { icon?: string }>();

  apply(scope: ShadowRoot, values: PreferenceMap): number {
    let matches = 0;
    for (const row of scope.querySelectorAll<HTMLElement & { href?: string }>("ha-list-item-button")) {
      const href = row.href || row.getAttribute("href");
      const original = row.querySelector<HTMLElement>(":scope > ha-icon[slot=start]:not([data-mha-owned]), :scope > ha-svg-icon[slot=start]:not([data-mha-owned])");
      if (!href?.startsWith("/") || !original) continue;
      const path = href.split(/[?#]/)[0]!;
      const icon = (Object.hasOwn(values, path.slice(1)) ? values[path.slice(1)] : undefined) ??
        (Object.hasOwn(values, path) ? values[path] : undefined);
      if (!icon) {
        this.#remove(original);
        continue;
      }
      let replacement = this.#active.get(original);
      if (!replacement || replacement.parentElement !== row) {
        replacement?.remove();
        replacement = document.createElement("ha-icon");
        replacement.dataset.mhaOwned = "";
        replacement.slot = "start";
        replacement.setAttribute("aria-hidden", "true");
        original.after(replacement);
        this.#active.set(original, replacement);
      }
      replacement.icon = icon;
      original.dataset.mhaOriginalIcon = "";
      matches++;
    }
    return matches;
  }

  #remove(original: HTMLElement): void {
    delete original.dataset.mhaOriginalIcon;
    this.#active.get(original)?.remove();
    this.#active.delete(original);
  }

  prune(active: ReadonlySet<ShadowRoot>): void {
    for (const original of this.#active.keys()) {
      const root = original.getRootNode();
      if (!(root instanceof ShadowRoot) || !active.has(root)) this.#remove(original);
    }
  }
}
