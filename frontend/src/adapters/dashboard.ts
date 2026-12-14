import { getLanguage, t } from "../i18n";
import { navigate, type Hass } from "../ha";
import type { Values } from "../registry";
import { mobilePhone } from "./header";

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

interface ActionItem {
  label: string;
  icon?: string;
  run: () => void;
  disabled: boolean;
}

type NativeItem = HTMLElement & { value?: string; disabled?: boolean };
type NativeIcon = HTMLElement & { path?: string };
const dotsVertical = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";

function actionMenu(container: Element, hass: Hass): HTMLElement | undefined {
  const menu = document.createElement("ha-dropdown");
  menu.dataset.mhaOwned = "";
  const actions = new Map<string, () => void>();
  const icon = (path: string) => {
    const node = document.createElement("ha-svg-icon") as NativeIcon;
    node.path = path;
    node.setAttribute("aria-hidden", "true");
    return node;
  };
  const itemNode = ({ label, icon: path }: { label: string; icon?: string }) => {
    const node = document.createElement("ha-dropdown-item") as NativeItem;
    if (path) {
      const image = icon(path);
      image.slot = "icon";
      node.append(image);
    }
    node.append(label);
    return node;
  };
  const add = (parent: HTMLElement, item: ActionItem, slot?: string) => {
    const node = itemNode(item);
    node.value = String(actions.size);
    node.toggleAttribute("disabled", item.disabled);
    if (slot) node.slot = slot;
    actions.set(node.value, item.run);
    parent.append(node);
  };

  for (const source of container.children) {
    if (source.localName === "ha-icon-button") {
      const button = source as NativeIcon;
      add(menu, { label: labelOf(button), icon: button.path, disabled: button.hasAttribute("disabled"), run: () => button.click() });
    } else if (source.localName === "ha-dropdown") {
      const trigger = source.querySelector<NativeIcon>('ha-icon-button[slot="trigger"]');
      const items = [...source.querySelectorAll<NativeItem>(":scope > ha-dropdown-item")].filter((item) => typeof item.value === "string");
      if (!items.length) continue;
      const group = trigger && trigger.id !== "dashboardmenu" && items.length > 1
        ? itemNode({ label: labelOf(trigger), icon: trigger.path }) : undefined;
      for (const item of items) {
        add(group ?? menu, {
          label: labelOf(item),
          icon: item.querySelector<NativeIcon>("ha-svg-icon")?.path,
          disabled: item.disabled === true || item.hasAttribute("disabled"),
          run: () => source.dispatchEvent(new CustomEvent("wa-select", { detail: { item }, bubbles: true, composed: true })),
        }, group ? "submenu" : undefined);
      }
      if (group) menu.append(group);
    }
  }
  if (!actions.size) return;
  menu.dataset.mhaActionMenu = "";
  menu.setAttribute("placement", "bottom-end");
  menu.setAttribute("distance", "8");
  const trigger = document.createElement("ha-icon-button") as NativeIcon & { label?: string };
  trigger.slot = "trigger";
  trigger.dataset.mhaActionTrigger = "";
  trigger.path = dotsVertical;
  trigger.label = hass.localize?.("ui.panel.lovelace.editor.menu.open") || t("ui.dashboard_actions");
  menu.prepend(trigger);
  menu.addEventListener("wa-select", (event) => {
    const value = (event as CustomEvent<{ item?: NativeItem }>).detail?.item?.value;
    if (value === undefined) return;
    event.stopPropagation();
    actions.get(value)?.();
  });
  return menu;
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
    const actions = toolbar.querySelector<HTMLElement>(".action-items");
    const groupActions = values["header.actions"] === true && !mobilePhone();
    const targets = [toolbar, ...tabs, ...(actions ? [actions, ...actions.querySelectorAll("ha-icon-button,ha-dropdown-item")] : [])];
    const key = JSON.stringify([getLanguage(), values["tabs.style"], values["tabs.content"],
      groupActions, root.lovelace?.config?.views?.map(({ title, path, subview, icon }) => [title, path, subview, icon]),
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
    const contentMode = values["tabs.content"];
    const routes: { label: string; href: string; active: boolean }[] = [];
    for (const tab of tabs) {
      const index = Number(tab.getAttribute("panel"));
      const view = root.lovelace?.config?.views?.[index];
      const label = view?.title || tab.getAttribute("aria-label") || tab.textContent?.trim() ||
        hass.localize?.("ui.panel.lovelace.views.unnamed_view") || t("ui.view");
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
      const [details, menu] = popover(t("ui.views"));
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
    if (groupActions && actions) {
      const menu = actionMenu(actions, hass);
      if (menu) {
        original.add(actions);
        actions.after(menu);
        added.push(menu);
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
