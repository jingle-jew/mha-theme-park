/** Visual input modality only. HA keeps ownership of actual focus, dialog
 * restoration and keyboard navigation. Discover only the affected controls
 * on the event path, not every shadow tree in the application. */
import { acrossShadow } from "./shadow";

const marker = "data-mha-pointer-focus";
const rules: Record<string, string> = {
  "ha-badge": `
.badge:focus-visible {
  border-color: var(--ha-card-border-color,var(--divider-color,#e0e0e0)) !important;
  --shadow-focus: 0 0 0 0 transparent !important;
  box-shadow: var(--ha-card-box-shadow,none) !important;
}
`,
  "ha-list-item-button": `
:host(:focus-visible) .base,
.control:focus-visible::before {
  outline-color: transparent !important;
  animation: none !important;
}
`,
};

// Card focus is drawn by the enclosing card template, not necessarily in
// ha-card's own shadow root. Keep the normal themed border and shadow.
const cardRules = `
ha-card[${marker}]:is(:focus-visible,:has(ha-tile-container[focused])) {
  border-color: var(--ha-card-border-color,var(--divider-color,#e0e0e0)) !important;
  --shadow-focus: 0 0 0 0 transparent !important;
  outline-color: transparent !important;
}
ha-card[${marker}]:focus-visible {
  outline-color: transparent !important;
}
ha-card[${marker}]:focus-visible:not(:active) ha-state-icon {
  transform: none;
}
`;
const cardChildRules: Record<string, string> = {
  "ha-tile-container": '.background:focus-visible {outline-color:transparent!important;}',
  "ha-tile-icon": '.container:focus-visible {outline-color:transparent!important;}',
  "hui-area-card": '.picture[role="button"]:focus-visible {outline-color:transparent!important;}',
  "hui-generic-entity-row": '.row:focus-visible:not(:hover) {background-color:transparent!important;}',
};

export class DialogFocus {
  #enabled = false;
  #pointer = false;
  #styles = new Map<HTMLElement, HTMLStyleElement>();

  apply(enabled: boolean): void {
    if (this.#enabled === enabled) return;
    this.#enabled = enabled;
    if (enabled) {
      window.addEventListener("pointerdown", this.#onPointer, true);
      window.addEventListener("keydown", this.#onKey, true);
      window.addEventListener("focusin", this.#onFocus, true);
    } else {
      window.removeEventListener("pointerdown", this.#onPointer, true);
      window.removeEventListener("keydown", this.#onKey, true);
      window.removeEventListener("focusin", this.#onFocus, true);
      this.#keyboard();
    }
  }

  #remove(host: HTMLElement, style: HTMLStyleElement): void {
    host.removeAttribute(marker);
    style.remove();
    this.#styles.delete(host);
  }

  #keyboard(): void {
    this.#pointer = false;
    for (const [host, style] of this.#styles) this.#remove(host, style);
  }

  #decorate(event: Event): void {
    if (!this.#pointer) return;
    for (const [host, style] of this.#styles) {
      if (!host.isConnected) this.#remove(host, style);
    }
    for (const target of event.composedPath()) {
      if (!(target instanceof HTMLElement) || this.#styles.has(target)) continue;
      let root: Document | ShadowRoot | null = target.shadowRoot;
      let css = rules[target.localName];
      if (!css && acrossShadow(target, "hui-root")) {
        if (target.localName === "ha-card") {
          const outer = target.getRootNode();
          if (outer instanceof ShadowRoot) {
            root = outer;
            css = cardRules;
          }
        } else css = cardChildRules[target.localName];
      }
      if (!css || !root) continue;
      const style = document.createElement("style");
      style.dataset.mhaOwned = "";
      style.dataset.mha = "pointer-focus";
      style.textContent = css;
      target.setAttribute(marker, "");
      root.append(style);
      this.#styles.set(target, style);
    }
  }

  #onPointer = (event: PointerEvent): void => {
    if (!event.isTrusted) return;
    this.#pointer = true;
    this.#decorate(event);
  };

  #onKey = (event: KeyboardEvent): void => {
    if (!event.isTrusted || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
    this.#keyboard();
  };

  // A dialog or other native component can restore focus programmatically.
  // Apply the current modality to that target without touching its focus.
  #onFocus = (event: FocusEvent): void => this.#decorate(event);
}
