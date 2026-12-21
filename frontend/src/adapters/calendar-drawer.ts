import { t, type TranslationKey } from "../i18n";

const viewKeys = new Map<string, TranslationKey>([
  ["dayGridMonth", "ui.calendar_month"],
  ["dayGridWeek", "ui.calendar_week"],
  ["dayGridDay", "ui.calendar_day"],
  ["listWeek", "ui.calendar_list"],
]);

type Icon = HTMLElement & { path?: string };

/** Enhance HA's dropdown in place, keeping its trigger, filters and keyboard navigation. */
export function phoneDrawer(menu: HTMLElement, header: HTMLElement) {
  // The toolbar can be present before its nested Lit components finish rendering.
  let dispose: (() => void) | undefined;
  let frame = 0;
  let attempts = 0;
  const mount = () => {
    dispose = attachDrawer(menu, header);
    if (!dispose && ++attempts < 30) frame = requestAnimationFrame(mount);
  };
  mount();
  return () => {
    cancelAnimationFrame(frame);
    dispose?.();
  };
}

function attachDrawer(menu: HTMLElement, header: HTMLElement) {
  const group = header.querySelector("ha-button-toggle-group")?.shadowRoot;
  const trigger = menu.querySelector<HTMLElement>('ha-button[slot="trigger"]');
  const popup = menu.shadowRoot?.querySelector("wa-popup");
  if (!group || !trigger || !popup?.shadowRoot?.querySelector('[part="popup"]')) return;

  const originalSlot = menu.slot;
  const style = document.createElement("style");
  style.textContent = `
    wa-popup { --auto-size-available-height:100dvh!important; }
    wa-popup::part(popup) {
      position:fixed!important; inset:auto!important;
      top:calc(10px + env(safe-area-inset-top))!important;
      left:calc(10px + env(safe-area-inset-left))!important;
      margin:0!important;
    }
    wa-popup::part(popup)::backdrop { background:rgb(0 0 0 / 48%); }
    @media (prefers-reduced-motion:no-preference) {
      wa-popup[active]::part(popup) { animation:mha-drawer-in 190ms ease-out; }
      @keyframes mha-drawer-in { from { translate:-105% 0; } }
    }
  `;
  const title = document.createElement("div");
  title.dataset.mhaOwned = "calendar-filters";
  const divider = document.createElement("wa-divider");
  const rows = new Map<HTMLElement, HTMLElement>();
  const clear = () => {
    for (const row of rows.keys()) row.remove();
    rows.clear();
    title.remove();
    divider.remove();
    style.remove();
    if (menu.slot !== originalSlot) menu.slot = originalSlot;
    menu.removeAttribute("data-mha-drawer");
    header.removeAttribute("data-mha-drawer");
  };
  const sync = () => {
    const buttons = [...group.querySelectorAll<HTMLElement>("ha-button[value]")];
    const icons = buttons.map(b => b.querySelector<Icon>("ha-svg-icon[aria-label]"));
    // HA can initially render empty aria-labels while translations load.
    const labels = buttons.map((button, i) => {
      const key = viewKeys.get(button.getAttribute("value")!);
      return icons[i]?.ariaLabel?.trim() || (key && t(key));
    });
    if (!buttons.length || labels.some(label => !label) || icons.some(icon => !icon?.path)) {
      clear();
      return;
    }
    const previous = [...rows.values()];
    if (buttons.length !== previous.length || buttons.some((button, i) => previous[i] !== button)) {
      clear();
      menu.shadowRoot!.append(style);
      menu.prepend(divider, title);
      for (const button of buttons) {
        const row = document.createElement("ha-dropdown-item");
        row.dataset.mhaOwned = "calendar-view";
        const icon = document.createElement("ha-svg-icon");
        icon.slot = "icon";
        row.append(icon, document.createTextNode(""));
        rows.set(row, button);
        divider.before(row);
      }
      // A blurred toolbar becomes the containing block for fixed descendants.
      // Project the original dropdown into the content slot without moving Lit nodes.
      menu.slot = "";
      menu.setAttribute("data-mha-drawer", "");
      header.setAttribute("data-mha-drawer", "");
    }
    title.textContent = trigger.textContent?.trim() ?? "";
    let i = 0;
    for (const [row, button] of rows) {
      const icon = icons[i]!;
      (row.firstChild as Icon).path = icon.path;
      row.lastChild!.textContent = labels[i++]!;
      row.setAttribute("aria-current", String(button.getAttribute("appearance") === "accent"));
    }
  };
  const select = (event: Event) => {
    const button = rows.get((event as CustomEvent).detail.item);
    button?.shadowRoot?.querySelector("button")?.click();
  };
  sync();
  if (!rows.size) return;
  const observer = new MutationObserver(sync);
  observer.observe(group, {childList:true, subtree:true, attributes:true, attributeFilter:["appearance","aria-label"]});
  menu.addEventListener("wa-select", select);
  return () => {
    observer.disconnect();
    menu.removeEventListener("wa-select", select);
    clear();
  };
}
