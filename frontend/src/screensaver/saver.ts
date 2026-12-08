import { makeBackground, type Values } from "../registry";

export class ScreenSaver {
  #dialog?: HTMLDialogElement;
  #clock?: number;

  get active(): boolean { return this.#dialog?.open === true; }

  open(values: Values, close: () => void, preview = false): boolean {
    this.close();
    if (typeof HTMLDialogElement.prototype.showModal !== "function") return false;
    const dialog = document.createElement("dialog");
    dialog.dataset.mhaOwned = "";
    dialog.dataset.mhaSaver = preview ? "preview" : "active";
    dialog.setAttribute("aria-label", preview ? "Aperçu de la veille" : "Écran de veille");
    const base = makeBackground(values["screensaver.kind"], values["screensaver.color"], values["screensaver.end"], values["screensaver.image"]);
    const dim = typeof values["screensaver.dim"] === "number" ? values["screensaver.dim"] : 78;
    dialog.style.cssText = "box-sizing:border-box;position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;margin:0;padding:0;border:none;overflow:hidden;background:transparent;color:white;";
    const button = document.createElement("button");
    button.type = "button";
    button.autofocus = true;
    button.setAttribute("aria-label", preview ? "Fermer l’aperçu de veille" : "Réveiller l’écran");
    button.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;";
    // Filter only the background, never the clock or its dimming overlay.
    // Extend the painted surface by three standard deviations to avoid
    // sampling transparent pixels at the viewport edges.
    const background = document.createElement("span");
    background.dataset.mhaSaverBackground = "";
    background.setAttribute("aria-hidden", "true");
    const rawBlur = values["screensaver.blur"];
    const blur = typeof rawBlur === "string" && /^\d+(?:\.\d+)?px$/.test(rawBlur)
      ? Math.min(32, Math.max(0, parseFloat(rawBlur))) : 0;
    background.style.cssText = "position:absolute;pointer-events:none;background-size:cover;background-position:center;";
    background.style.inset = `${-Math.ceil(blur * 3)}px`;
    if (base) background.style.backgroundImage = values["screensaver.kind"] === "solid" ? "none" : base;
    if (base && values["screensaver.kind"] === "solid") background.style.backgroundColor = base;
    if (blur > 0) background.style.filter = `blur(${blur}px)`;
    button.append(background);
    const veil = document.createElement("span");
    veil.setAttribute("aria-hidden", "true");
    veil.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;background:rgb(0 0 0 / ${dim}%);pointer-events:none`;
    if (values["screensaver.clock"] === true) {
      const clock = document.createElement("time");
      clock.style.cssText = "font:600 clamp(3rem,12vmin,9rem)/1 system-ui;font-variant-numeric:tabular-nums;text-shadow:0 1px 7px #000b";
      const update = () => {
        const now = new Date();
        clock.dateTime = now.toISOString();
        clock.textContent = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(now);
      };
      update();
      this.#clock = window.setInterval(update, 1000 * 15);
      veil.append(clock);
    }
    button.append(veil);
    dialog.append(button);
    const finish = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      close();
    };
    // The modal keeps HA inert until the click from the complete gesture is consumed.
    dialog.addEventListener("click", finish, { capture: true });
    dialog.addEventListener("cancel", finish, { capture: true });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") finish(event);
      else if (!["Tab", "Enter", " "].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) finish(event);
      else event.stopPropagation();
    });
    for (const type of ["pointerdown", "pointerup", "touchstart", "touchend", "keyup", "contextmenu"]) {
      dialog.addEventListener(type, (event) => event.stopPropagation());
    }
    document.body.append(dialog);
    this.#dialog = dialog;
    try {
      dialog.showModal();
      button.focus({ preventScroll: true });
      return true;
    } catch {
      this.close();
      return false;
    }
  }

  close(): void {
    clearInterval(this.#clock);
    this.#clock = undefined;
    if (this.#dialog?.open) this.#dialog.close();
    this.#dialog?.remove();
    this.#dialog = undefined;
  }
}
