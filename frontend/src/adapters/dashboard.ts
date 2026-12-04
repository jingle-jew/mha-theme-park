import { navigate, type Hass } from "../ha";
import type { Values } from "../registry";

interface View { title?: string; path?: string; icon?: string; subview?: boolean }
interface Dashboard extends HTMLElement {
  lovelace?: { editMode?: boolean; config?: { views?: View[] } };
  _curView?: number;
  panel?: { title?: string };
  embedded?: boolean;
  updateComplete?: Promise<boolean>;
}

function own<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.dataset.mhaOwned = "";
  return element;
}

export function inEdit(root: HTMLElement): boolean {
  return (root as Dashboard).lovelace?.editMode === true || !!root.shadowRoot?.querySelector(".edit-mode");
}

export function subview(root: HTMLElement): boolean {
  return !!root.shadowRoot?.querySelector(".toolbar ha-icon-button-arrow-prev");
}

function popover(title: string): [HTMLDetailsElement, HTMLElement] {
  const details = own("details");
  details.dataset.mhaMenu = "";
  const summary = document.createElement("summary");
  summary.textContent = title;
  const menu = document.createElement("nav");
  menu.setAttribute("aria-label", title);
  details.append(summary, menu);
  details.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && details.open) {
      event.stopPropagation();
      details.open = false;
      summary.focus();
    }
  });
  return [details, menu];
}

function labelOf(button: Element): string {
  return (button as HTMLElement & { label?: string }).label?.trim() || button.textContent?.trim() || "Action";
}

interface Action {
  label: string;
  run: () => void;
  disabled: boolean;
}

function headerActions(container: Element): Action[] {
  const buttons = [...container.querySelectorAll<HTMLElement>(":scope > ha-icon-button")];
  const direct = buttons.map((button) => ({
    label: labelOf(button),
    disabled: button.hasAttribute("disabled"),
    run: () => button.click(),
  }));
  const nested = [...container.querySelectorAll<HTMLElement>(":scope > ha-dropdown")].flatMap((dropdown) => {
    const group = dropdown.querySelector('ha-icon-button[slot="trigger"]');
    return [...dropdown.querySelectorAll<HTMLElement & { value?: string }>(":scope > ha-dropdown-item")]
      .filter((item) => typeof item.value === "string")
      .map((item) => ({
        label: `${group ? labelOf(group) + " · " : ""}${labelOf(item)}`,
        disabled: item.hasAttribute("disabled"),
        // The native menu reads the selected item's own data, with action closures installed by HA.
        run: () => dropdown.dispatchEvent(new CustomEvent("wa-select", { detail: { item }, bubbles: true, composed: true })),
      }));
  });
  return [...direct, ...nested];
}

export class DashboardControls {
  #cleanup = new Map<HTMLElement, () => void>();
  #signatures = new WeakMap<HTMLElement, { key: string; targets: Element[] }>();

  apply(element: HTMLElement, values: Values, hass: Hass, path: string): boolean {
    const root = element as Dashboard;
    const toolbar = root.shadowRoot?.querySelector(".toolbar");
    if (!toolbar || root.embedded || inEdit(root)) {
      this.remove(element);
      return false;
    }
    const group = toolbar.querySelector("ha-tab-group");
    const tabs = [...(group?.querySelectorAll<HTMLElement>("ha-tab-group-tab:not(.hide-tab)") ?? [])];
    const title = toolbar.querySelector<HTMLElement>(".main-title");
    const actions = toolbar.querySelector<HTMLElement>(".action-items");
    const isSubview = subview(root);
    const name = root.panel?.title || hass.panels?.[path]?.title ||
      (path === "lovelace" ? hass.localize?.("panel.lovelace") || "Overview" : undefined);
    const targets = [toolbar, ...tabs, ...(title ? [title] : []), ...(actions ? [actions, ...actions.querySelectorAll("ha-icon-button,ha-dropdown-item")] : [])];
    const key = JSON.stringify([name, isSubview, values["title.visible"], values["tabs.style"], values["tabs.content"],
      values["header.actions"], root.lovelace?.config?.views?.map(({ title, path, subview, icon }) => [title, path, subview, icon]),
      tabs.map((tab) => [tab.dataset.path, tab.getAttribute("aria-selected")]), actions?.textContent]);
    const previous = this.#signatures.get(root);
    if (previous?.key === key && previous.targets.length === targets.length &&
        previous.targets.every((target, index) => target === targets[index])) return true;
    this.remove(element);
    this.#signatures.set(root, { key, targets });
    const original = new Set<HTMLElement>();
    const added: HTMLElement[] = [];
    const restoreTab: (() => void)[] = [];
    this.#cleanup.set(element, () => {
      for (const restore of restoreTab) restore();
      for (const node of original) delete node.dataset.mhaHide;
      for (const node of added) node.remove();
    });
    if (!isSubview && values["title.visible"] !== undefined) {
      if (title) original.add(title);
      if (values["title.visible"] === true && name) {
        const node = own("span");
        node.dataset.mhaDashboardTitle = "";
        node.textContent = name;
        node.title = name;
        toolbar.insertBefore(node, title ?? group ?? actions);
        added.push(node);
      }
    }

    const contentMode = values["tabs.content"];
    const routes: { label: string; href: string; active: boolean }[] = [];
    for (const tab of tabs) {
      const index = Number(tab.getAttribute("panel"));
      const view = root.lovelace?.config?.views?.[index];
      const label = view?.title || tab.getAttribute("aria-label") || tab.textContent?.trim() ||
        hass.localize?.("ui.panel.lovelace.views.unnamed_view") || "Vue";
      const tabPath = tab.dataset.path;
      if (tabPath && !view?.subview) routes.push({
        label, href: `/${path}/${encodeURIComponent(tabPath)}`,
        active: tab.getAttribute("aria-selected") === "true" || tab.hasAttribute("active"),
      });
      if (contentMode === undefined || values["tabs.style"] === "hidden") continue;
      const icon = view?.icon;
      const oldLabel = tab.getAttribute("aria-label");
      if (!oldLabel) tab.setAttribute("aria-label", label);
      tab.dataset.mhaTab = "";
      restoreTab.push(() => {
        delete tab.dataset.mhaTab;
        if (!oldLabel && tab.getAttribute("aria-label") === label) tab.removeAttribute("aria-label");
      });
      if (icon && contentMode !== "name") {
        const node = document.createElement("ha-icon") as HTMLElement & { icon: string };
        node.dataset.mhaOwned = "";
        node.icon = icon;
        node.setAttribute("aria-hidden", "true");
        tab.append(node);
        added.push(node);
      }
      if (contentMode !== "icon" || !icon) {
        const node = own("span");
        node.dataset.mhaTabText = "";
        node.textContent = label;
        tab.append(node);
        added.push(node);
      }
    }
    if (values["tabs.style"] === "hidden" && group && routes.length) {
      const [details, menu] = popover("Vues");
      details.dataset.mhaViews = "";
      for (const item of routes) {
        const anchor = document.createElement("a");
        anchor.href = item.href;
        anchor.textContent = item.label;
        if (item.active) anchor.setAttribute("aria-current", "page");
        anchor.addEventListener("click", (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          details.open = false;
          navigate(item.href);
        });
        menu.append(anchor);
      }
      group.setAttribute("data-mha-tab-list", "");
      restoreTab.push(() => group.removeAttribute("data-mha-tab-list"));
      group.after(details);
      added.push(details);
    }
    if (values["header.actions"] === true && actions) {
      const items = headerActions(actions);
      if (items.length) {
        original.add(actions);
        const [details, menu] = popover("Actions");
        for (const item of items) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = item.label;
          button.disabled = item.disabled;
          button.onclick = () => {
            details.open = false;
            item.run();
          };
          menu.append(button);
        }
        actions.after(details);
        added.push(details);
      }
    }
    for (const node of original) node.dataset.mhaHide = "";

    return true;
  }

  remove(element: HTMLElement): void {
    this.#cleanup.get(element)?.();
    this.#cleanup.delete(element);
    this.#signatures.delete(element);
  }

  prune(elements?: ReadonlySet<HTMLElement>): void {
    for (const element of this.#cleanup.keys()) if (!elements?.has(element)) this.remove(element);
  }
}
