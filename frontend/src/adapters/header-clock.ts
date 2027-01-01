import type { Hass } from "../ha";
import { getLanguage, t } from "../i18n";
import type { Values } from "../registry";
import { inEdit } from "./dashboard";
import { mobileLayout, nativeHeaderHosts, panelHeaderSelector } from "./header";
import { acrossShadow, type ShadowWatch } from "./shadow";

const hosts = [...nativeHeaderHosts, "ha-header-bar", "hui-root"];
const headerRows: Record<string, string> = {
  "ha-top-app-bar-fixed": ".top-app-bar > .row",
  "ha-two-pane-top-app-bar-fixed": ".top-app-bar > .row",
  "ha-header-bar": ".header-bar > .row",
  "hass-subpage": ".toolbar-content",
  "hass-tabs-subpage": ".toolbar-content",
  "ha-panel-app": ".header",
  "hui-root": ".header .toolbar",
};

export function headerClockRules(root: ShadowRoot): string {
  const name = root.host.localName;
  const row = headerRows[name];
  if (!row) return "";

  const safeArea = "var(--safe-area-inset-right,0px)";
  // Subpage toolbars already reserve the safe area outside the clock's row.
  const inset = row === ".toolbar-content" ? "0px" :
    name === "ha-panel-app" ? `var(--safe-area-content-inset-right,${safeArea})` : safeArea;
  const selector = `${row}:has(> [data-mha-header-clock])`;
  return `
    ${selector} { padding-right:calc(4px + ${inset}); }
    @media (min-width:871px) {
      ${selector} { padding-right:calc(12px + ${inset}); }
    }
    [data-mha-header-clock] time {
      display:inline-flex; align-items:center; gap:0.5em;
    }
    .mha-clock-date {
      max-inline-size:min(25ch, 35vw); overflow:hidden; text-overflow:ellipsis;
    }
    .mha-clock-display { display:inline-flex; align-items:center; }
    .mha-clock-dial {
      display:inline-block; position:relative; box-sizing:border-box;
      inline-size:20px; block-size:20px; border:1px solid currentColor; border-radius:50%;
    }
    .mha-clock-dial::after {
      content:""; position:absolute; inset:calc(50% - 1px); border-radius:50%; background:currentColor;
    }
    .mha-clock-hand {
      position:absolute; width:1px; bottom:50%; left:calc(50% - .5px); transform-origin:50% 100%;
      background:currentColor; border-radius:1px;
    }
    .mha-clock-hours { height:27%; width:2px; left:calc(50% - 1px); rotate:var(--mha-clock-hours); }
    .mha-clock-minutes { height:38%; rotate:var(--mha-clock-minutes); }
    .mha-clock-seconds { height:44%; rotate:var(--mha-clock-seconds); opacity:0.5; }
    @media (prefers-reduced-motion:no-preference) {
      [data-mha-header-clock][data-blink-off] .mha-clock-separator { visibility:hidden; }
    }`;
}

function activeRow(watch: ShadowWatch, resolver: Element): HTMLElement | undefined {
  let chosen: { row: HTMLElement; bounds: DOMRect } | undefined;
  for (const tag of hosts) for (const host of watch.of(tag)) {
    const fallback = host.matches(panelHeaderSelector) && host.nextElementSibling === resolver;
    if (!fallback && acrossShadow(host, "partial-panel-resolver") !== resolver) continue;
    if (acrossShadow(host, "ha-dialog,wa-dialog,ha-bottom-sheet,ha-card") ||
      (tag === "hui-root" && (host.hasAttribute("embedded") || inEdit(host)))) continue;
    const row = host.shadowRoot?.querySelector<HTMLElement>(headerRows[tag]!);
    if (!row) continue;
    const bounds = row.getBoundingClientRect();
    if (!bounds.width || !bounds.height || bounds.bottom <= 0 || getComputedStyle(row).visibility === "hidden") continue;
    if (!chosen || bounds.top < chosen.bounds.top - 1 ||
      (Math.abs(bounds.top - chosen.bounds.top) <= 1 && bounds.width > chosen.bounds.width)) chosen = { row, bounds };
  }
  return chosen?.row;
}

function dial(seconds: boolean): HTMLSpanElement {
  const face = document.createElement("span");
  face.dataset.mhaOwned = "";
  face.className = "mha-clock-dial";
  face.setAttribute("aria-hidden", "true");
  for (const hand of seconds ? ["hours", "minutes", "seconds"] : ["hours", "minutes"]) {
    const element = document.createElement("span");
    element.className = `mha-clock-hand mha-clock-${hand}`;
    face.append(element);
  }
  return face;
}

function blinkingTime(parts: Intl.DateTimeFormatPart[]): (string | HTMLSpanElement)[] {
  const fields = new Set(["hour", "minute", "second"]);
  return parts.map((part, index) => {
    if (part.type !== "literal" ||
      !fields.has(parts[index - 1]?.type ?? "") || !fields.has(parts[index + 1]?.type ?? "")) return part.value;
    const separator = document.createElement("span");
    separator.dataset.mhaOwned = "";
    separator.className = "mha-clock-separator";
    separator.textContent = part.value;
    return separator;
  });
}

export class HeaderClock {
  #button?: HTMLButtonElement;
  #time?: HTMLTimeElement;
  #date?: HTMLSpanElement;
  #display?: HTMLSpanElement;
  #dial?: HTMLSpanElement;
  #clockFormat?: Intl.DateTimeFormat;
  #dateFormat?: Intl.DateTimeFormat;
  #dialFormat?: Intl.DateTimeFormat;
  #formatKey?: string;
  #seconds = false;
  #blink = false;
  #timer = 0;

  apply(watch: ShadowWatch, main: HTMLElement | undefined, hass: Hass | undefined, values: Values): void {
    const resolver = values["header.clock"] === true && !mobileLayout() && !hass?.kioskMode && main?.shadowRoot?.querySelector("partial-panel-resolver");
    const row = resolver ? activeRow(watch, resolver) : undefined;
    if (!row) { this.clear(); return; }
    const language = hass?.locale?.language ?? hass?.language ?? getLanguage();
    const format = hass?.locale?.time_format;
    const zone = hass?.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
    const date = values["header.clockDate"] === true;
    const weekday = values["header.clockWeekday"] === true;
    const analog = values["header.clockStyle"] === "analog";
    const seconds = values["header.clockSeconds"] === true;
    const blink = !analog && values["header.clockBlink"] === true;
    const key = JSON.stringify([language, format, zone, date, weekday, analog, seconds, blink]);
    const changed = key !== this.#formatKey;
    if (changed) {
      const clock = format === "12" || format === "24" ? format === "12" :
        new Intl.DateTimeFormat(format === "system" ? undefined : language, { hour: "numeric" }).resolvedOptions().hour12;
      const timeFields = { hour: "numeric", minute: "2-digit", second: seconds ? "2-digit" : undefined } as const;
      this.#clockFormat = new Intl.DateTimeFormat(language, {
        ...timeFields, hourCycle: clock ? "h12" : "h23", timeZone: zone,
      });
      this.#dateFormat = date || weekday ? new Intl.DateTimeFormat(language, {
        month: date ? "short" : undefined, day: date ? "numeric" : undefined,
        weekday: weekday ? "short" : undefined, timeZone: zone,
      }) : undefined;
      this.#dialFormat = analog ? new Intl.DateTimeFormat("en-US", {
        ...timeFields, hourCycle: "h23", timeZone: zone,
      }) : undefined;
      this.#seconds = seconds;
      this.#blink = blink;
      this.#dial = undefined;
      this.#display?.replaceChildren();
      this.#formatKey = key;
    }
    if (!this.#button) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.mhaOwned = "";
      button.dataset.mhaHeaderClock = "";
      button.setAttribute("aria-haspopup", "dialog");
      button.style.cssText = `order:1; flex:none; margin-inline-start:var(--ha-space-2,8px); color:inherit; background:none;
        display:inline-flex; align-items:center; pointer-events:auto;
        border:0; padding:4px 6px; border-radius:var(--ha-border-radius-sm,6px); font:inherit;
        font-size:var(--ha-font-size-m,14px); font-variant-numeric:tabular-nums; white-space:nowrap; cursor:pointer;`;
      button.addEventListener("click", () => button.dispatchEvent(new Event("hass-show-notifications", { bubbles: true, composed: true })));
      this.#time = document.createElement("time");
      this.#date = document.createElement("span");
      this.#date.className = "mha-clock-date";
      this.#display = document.createElement("span");
      this.#display.className = "mha-clock-display";
      this.#time.append(this.#date, this.#display);
      button.append(this.#time);
      this.#button = button;
      document.addEventListener("visibilitychange", this.#tick);
    }
    this.#button.title = t("ui.open_notifications");
    if (this.#button.parentElement !== row) row.append(this.#button);
    if (changed || !this.#timer) this.#tick();
  }

  #tick = (): void => {
    clearTimeout(this.#timer);
    this.#timer = 0;
    if (!this.#button?.isConnected || !this.#time || !this.#date || !this.#display || !this.#clockFormat) return;
    const now = new Date();
    const time = this.#clockFormat.format(now);
    const date = this.#dateFormat?.format(now) ?? "";
    if (this.#date.textContent !== date) this.#date.textContent = date;
    this.#date.hidden = !date;
    if (this.#dialFormat) {
      if (!this.#dial) {
        this.#dial = dial(this.#seconds);
        this.#display.replaceChildren(this.#dial);
      }
      const parts = this.#dialFormat.formatToParts(now);
      const hours = Number(parts.find(part => part.type === "hour")?.value ?? 0);
      const minutes = Number(parts.find(part => part.type === "minute")?.value ?? 0);
      const seconds = Number(parts.find(part => part.type === "second")?.value ?? 0);
      this.#dial.style.setProperty("--mha-clock-hours", `${(hours % 12) * 30 + minutes * 0.5}deg`);
      this.#dial.style.setProperty("--mha-clock-minutes", `${minutes * 6 + seconds * 0.1}deg`);
      this.#dial.style.setProperty("--mha-clock-seconds", `${seconds * 6}deg`);
    } else if (this.#display.textContent !== time) {
      if (this.#blink) this.#display.replaceChildren(...blinkingTime(this.#clockFormat.formatToParts(now)));
      else this.#display.textContent = time;
    }
    this.#button.toggleAttribute("data-blink-off", this.#blink && now.getSeconds() % 2 === 1);
    this.#time.dateTime = now.toISOString();
    this.#button.setAttribute("aria-label", [this.#button.title, date, time].filter(Boolean).join(", "));
    const interval = this.#seconds || this.#blink ? 1_000 : 60_000;
    if (!document.hidden) this.#timer = window.setTimeout(this.#tick, interval - (now.getTime() % interval));
  };

  clear(): void {
    this.#button?.remove();
    this.#button = this.#time = undefined;
    this.#date = this.#display = this.#dial = undefined;
    clearTimeout(this.#timer);
    this.#timer = 0;
    document.removeEventListener("visibilitychange", this.#tick);
  }
}
