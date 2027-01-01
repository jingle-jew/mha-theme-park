import { phoneDrawer } from "./calendar-drawer";
import { phonePeriod } from "./calendar-swipe";
import { mobilePhone } from "./header";
import type { Hass } from "../ha";

type Action = HTMLElement & { path?: string; label?: string };

function owned(tag: string, name: string, slot?: string) {
  const node = document.createElement(tag);
  node.dataset.mhaOwned = name;
  if (slot) node.slot = slot;
  return node;
}

/** Keep HA's Lit-owned controls in place and delegate to their native handlers. */
export class CalendarHeader {
  #active?: { panel: HTMLElement; today: HTMLElement; refresh: Action; menu: HTMLElement;
    locale: string; dispose: () => void };

  apply(panels: Set<HTMLElement>, hass?: Hass) {
    const panel = [...panels].find(el => el.isConnected && el.hasAttribute("mobile"));
    const pane = panel?.shadowRoot?.querySelector("ha-two-pane-top-app-bar-fixed");
    const menu = pane?.querySelector<HTMLElement>('ha-dropdown[slot="title"],ha-dropdown[data-mha-drawer]');
    const refresh = pane?.querySelector<Action>('ha-icon-button[slot="actionItems"]:not([data-mha-owned])');
    const calendar = pane?.querySelector("ha-full-calendar[narrow]");
    const header = calendar?.shadowRoot?.querySelector<HTMLElement>(".header");
    const today = header?.querySelector<HTMLElement>(".controls.buttons > ha-button.today");
    const zone = hass?.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
    const locale = [hass?.language, zone].join("/");
    const active = this.#active;
    if (active && active.panel === panel && active.today === today && active.refresh === refresh &&
        active.menu === menu && active.locale === locale) return;
    this.clear();
    if (!panel || !pane || !menu || !refresh?.path || !header || !today ||
        !menu.querySelector('ha-button[slot="trigger"]') || !customElements.get("ha-dropdown-item")) return;

    const title = hass?.localize?.("panel.calendar");
    const label = today.textContent?.trim();
    const refreshLabel = refresh.label || hass?.localize?.("ui.common.refresh");
    if (!title || !label || !refreshLabel) return;

    const heading = owned("span", "calendar-title", "title");
    heading.textContent = title;
    const clearPeriod = mobilePhone() ? phonePeriod(header, heading) : undefined;
    const button: Action = owned("ha-icon-button", "calendar-today", "actionItems");
    button.label = label;
    const stamp = document.createElement("span");
    stamp.setAttribute("aria-hidden", "true");
    button.append(stamp);
    button.onclick = () => today.click();

    const item = owned("ha-dropdown-item", "calendar-refresh");
    const icon: Action = owned("ha-svg-icon", "calendar-refresh-icon", "icon");
    icon.path = refresh.path;
    item.append(icon, refreshLabel);
    // HA emits wa-select for both keyboard and pointer activation.
    const select = (event: Event) => {
      if ((event as CustomEvent<{ item: HTMLElement }>).detail.item === item) refresh.click();
    };
    menu.addEventListener("wa-select", select);

    const day = new Intl.DateTimeFormat(hass?.language, { day: "numeric", timeZone: zone });
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
    const badge = mobilePhone() ? owned("ha-badge", "calendar-agenda-today") : undefined;
    if (badge) badge.textContent = label;
    const root = calendar!.shadowRoot!;
    const updateBadge = () => {
      if (!badge) return;
      const list = root.querySelector('[data-mha-owned="continuous-agenda"]') ?? root.querySelector("#calendar .ha-fc-listWeek");
      const target = list?.querySelector(`.ha-fc-list-day-header[data-date="${date.format(new Date())}"]`);
      if (!target) badge.remove();
      else if (badge.parentElement !== target) target.append(badge);
    };
    // HA and the continuous list can both replace the current day during navigation.
    const days = badge ? new MutationObserver(updateBadge) : undefined;
    days?.observe(root, {childList:true, subtree:true, attributes:true, attributeFilter:["data-date"]});
    const updateDay = () => {
      updateBadge();
      const value = day.format(new Date());
      if (stamp.textContent !== value) stamp.textContent = value;
    };
    updateDay();
    const timer = window.setInterval(updateDay, 60_000);
    document.addEventListener("visibilitychange", updateDay);
    // A period spanning two years can wrap. Follow the actual view row.
    const observer = new ResizeObserver(() => {
      const row = today.parentElement;
      if (row) menu.style.setProperty("--mha-calendar-row", row.offsetTop + "px");
    });
    observer.observe(header);
    menu.before(heading);
    refresh.after(button);
    menu.insertBefore(item, menu.querySelector("wa-divider + ha-dropdown-item"));
    const clearDrawer = mobilePhone() ? phoneDrawer(menu, header) : undefined;
    pane.setAttribute("data-mha-calendar-mobile", "");
    this.#active = { panel, today, refresh, menu, locale, dispose() {
      clearDrawer?.();
      clearPeriod?.();
      observer.disconnect();
      menu.removeEventListener("wa-select", select);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateDay);
      pane.removeAttribute("data-mha-calendar-mobile");
      menu.style.removeProperty("--mha-calendar-row");
      days?.disconnect();
      badge?.remove();
      heading.remove();
      button.remove();
      item.remove();
    }};
  }

  clear() {
    this.#active?.dispose();
    this.#active = undefined;
  }
}
