import type { PreferenceMap } from "../registry";

export class Icons {
  #active = new Map<HTMLElement, HTMLElement & { icon?: string }>();

  apply(scope: ShadowRoot, values: PreferenceMap): number {
    let matches = 0;
    for (const row of scope.querySelectorAll<HTMLElement & { href?: string }>("ha-list-item-button")) {
      const href = row.href || row.getAttribute("href");
      // Older Settings rows wrap their icon in the native colored start slot.
      const original = row.querySelector<HTMLElement>(":scope > :is(ha-icon,ha-svg-icon)[slot=start]:not([data-mha-owned]), :scope > [slot=start] > :is(ha-icon,ha-svg-icon):not([data-mha-owned])");
      if (!href?.startsWith("/") || !original) continue;
      const path = href.split(/[?#]/)[0]!;
      const icon = (Object.hasOwn(values, path.slice(1)) ? values[path.slice(1)] : undefined) ??
        (Object.hasOwn(values, path) ? values[path] : undefined);
      if (!icon) {
        this.#remove(original);
        continue;
      }
      let replacement = this.#active.get(original);
      if (!replacement || replacement.parentElement !== original.parentElement) {
        replacement?.remove();
        replacement = document.createElement("ha-icon");
        replacement.dataset.mhaOwned = "";
        if (original.slot) replacement.slot = original.slot;
        // HA applies the Settings circle padding only to ha-svg-icon.
        if (scope.host.localName === "ha-config-navigation-list" &&
            original.matches("ha-svg-icon.icon-background[slot=start], .icon-background[slot=start] > ha-svg-icon")) {
          replacement.style.padding = getComputedStyle(original).padding;
          replacement.style.display = "inline-flex";
        }
        replacement.setAttribute("aria-hidden", "true");
        original.after(replacement);
        this.#active.set(original, replacement);
      }
      // Recent HA versions put the Settings circle on the icon itself.
      if (scope.host.localName === "ha-config-navigation-list" && original.slot === "start") {
        replacement.classList.toggle("icon-background", original.classList.contains("icon-background"));
        replacement.style.backgroundColor = original.style.backgroundColor;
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
