import { runtime } from "./runtime";
import { DialogFocus } from "./adapters/dialog-focus";
import type { Hass } from "./ha";

class PanelLoader extends HTMLElement {
  #hass?: Hass;
  #panel?: HTMLElement & { hass?: Hass; narrow?: boolean };
  #narrow = false;

  set hass(hass: Hass) {
    this.#hass = hass;
    if (this.#panel) this.#panel.hass = hass;
    runtime.bind(hass);
  }

  set narrow(narrow: boolean) {
    this.#narrow = narrow;
    if (this.#panel) this.#panel.narrow = narrow;
  }

  async connectedCallback(): Promise<void> {
    if (this.#panel) return;
    try {
      await import("./panel/panel");
      if (!this.isConnected || this.#panel) return;
      this.#panel = document.createElement("mha-theme-park-editor");
      this.#panel.hass = this.#hass;
      this.#panel.narrow = this.#narrow;
      // The panel is registered with handle_safe_area=True. The native
      // top app bar owns the safe-area insets, not the enclosing custom panel.
      this.style.display = "block";
      this.style.minWidth = "0";
      this.replaceChildren(this.#panel);
    } catch {
      this.textContent = "Le panneau MHA Theme Park n’a pas pu se charger. Ajoutez ?mha_safe=1 à l’adresse pour reprendre la main.";
    }
  }
}

customElements.define("mha-theme-park-panel", PanelLoader);


let effects: import("./adapters/effects").Effects | undefined;
let loading = false;
function refreshEffects(): void {
  const context = runtime.context();
  if (effects) effects.apply(context);
  else if (!loading && context && Object.keys(context.values).length > 0) {
    loading = true;
    void import("./adapters/effects").then(({ Effects }) => {
      effects = new Effects(runtime);
      effects.apply(runtime.context());
    }).catch(() => runtime.report("Adaptateurs", "erreur")).finally(() => { loading = false; });
  }
}
runtime.addEventListener("effects", refreshEffects);

// Pointer focus decoration is a default visual policy, independent of presets.
const dialogFocus = new DialogFocus();
const refreshFocus = () => dialogFocus.apply(runtime.frontendEnabled && Object.keys(runtime.values).some(key=>!key.startsWith("animations.")&&!key.startsWith("screensaver.")));
runtime.addEventListener("change", refreshFocus);
runtime.addEventListener("effects", refreshFocus);
refreshFocus();
