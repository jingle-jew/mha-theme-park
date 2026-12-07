import type { Hass, Unsubscribe } from "./ha";
import { stopSubscription } from "./ha";
import { dashboardPattern, definitions, setting, sanitizeEntries, type Entries, type Mode, type Values } from "./registry";
import { moduleIds, moduleOf, suspensionKey } from "./modules/registry";

export type Owner = "shared" | "personal" | "device";
export interface DocumentKey { owner: Owner; dashboard: string }
export interface PreferenceDocument extends DocumentKey { revision: number; entries: Entries }
export interface Snapshot { schema: 1; available?: boolean; enabled: boolean; controlRevision: number; documents: PreferenceDocument[] }
export const emptySnapshot: Snapshot = { schema: 1, enabled: false, controlRevision: 0, documents: [] };

export function sameKey(left: DocumentKey, right: DocumentKey): boolean {
  return left.owner === right.owner && left.dashboard === right.dashboard;
}

export function getDocument(documents: PreferenceDocument[], key: DocumentKey): PreferenceDocument {
  return documents.find((document) => sameKey(document, key)) ?? { ...key, revision: 0, entries: {} };
}

export function resolveRaw(documents: PreferenceDocument[], dashboard: string | undefined, mode: Mode): Values {
  const priorities: DocumentKey[] = [{ owner: "shared", dashboard: "" }];
  if (dashboard) priorities.push({ owner: "shared", dashboard });
  priorities.push({ owner: "personal", dashboard: "" });
  if (dashboard) priorities.push({ owner: "personal", dashboard });
  priorities.push({ owner: "device", dashboard: "" });

  const result: Values = {};
  for (const key of priorities) {
    const entries = getDocument(documents, key).entries;
    const keys = new Set([...Object.keys(definitions), ...Object.keys(entries).map(id => id.split("@")[0]!)]);
    for (const id of keys) {
      const definition = setting(id);
      if (!definition) continue;
      const applicable = (entry: Entries[string] | undefined) => entry && (entry.apply === "frontend" || dashboard !== undefined || (!key.dashboard && (id.startsWith("frame.") || definition.interfaceWide)));
      const specific = definition.modes ? entries[`${id}@${mode}`] : undefined;
      const general = entries[id];
      const entry = applicable(specific) ? specific : applicable(general) ? general : undefined;
      if (!entry) continue;
      const previous = result[id];
      if ((definition.type === "icons" || definition.type === "colors") && typeof previous === "object" && typeof entry.value === "object") {
        result[id] = { ...previous, ...entry.value };
      } else {
        result[id] = entry.value;
      }
    }
  }
  return result;
}

export function resolve(documents: PreferenceDocument[], dashboard: string | undefined, mode: Mode): Values {
  const raw = resolveRaw(documents, dashboard, mode);
  const suspended = new Set(moduleIds.filter(id => raw[suspensionKey(id)] === true));
  return Object.fromEntries(Object.entries(raw).filter(([key]) => {
    const id = moduleOf(key);
    return !key.startsWith("module.") && (!id || !suspended.has(id));
  }));
}

export function replaceDocument(documents: PreferenceDocument[], document: PreferenceDocument): PreferenceDocument[] {
  return [...documents.filter((item) => !sameKey(item, document)), document];
}

function readSnapshot(data: Snapshot): Snapshot {
  if (data.schema !== 1 || !Array.isArray(data.documents) || typeof data.enabled !== "boolean") throw Error("Unsupported preference schema");
  return {
    ...data,
    documents: data.documents.filter(({ owner, dashboard }) =>
      (owner === "shared" || owner === "personal") && (dashboard === "" || dashboardPattern.test(dashboard)),
    ).map((document) => ({ ...document, entries: sanitizeEntries(document.entries, false, !!document.dashboard) })),
  };
}

export class PreferenceClient {
  #stop?: Unsubscribe;

  constructor(private hass: Hass) {}

  async load(): Promise<Snapshot> {
    return readSnapshot(await this.hass.callWS<Snapshot>({ type: "mha_theme_park/get" }));
  }

  async subscribe(callback: (snapshot: Snapshot) => void): Promise<void> {
    this.#stop = await this.hass.connection.subscribeMessage<Snapshot>((value) => {
      try {
        callback(readSnapshot(value));
      } catch {
        callback(emptySnapshot);
      }
    }, { type: "mha_theme_park/subscribe" }, { resubscribe: false });
  }

  async save(document: PreferenceDocument): Promise<Snapshot> {
    return readSnapshot(await this.hass.callWS<Snapshot>({ ...document, type: "mha_theme_park/put" }));
  }

  async resetAll(owner: "shared" | "personal", documents: PreferenceDocument[]): Promise<Snapshot> {
    const revisions = Object.fromEntries(documents.filter((document) => document.owner === owner)
      .map((document) => [document.dashboard, document.revision]));
    return readSnapshot(await this.hass.callWS<Snapshot>({ type: "mha_theme_park/reset_all", owner, revisions }));
  }

  async enable(revision: number, enabled: boolean): Promise<Snapshot> {
    return readSnapshot(await this.hass.callWS<Snapshot>({ type: "mha_theme_park/enable", revision, enabled }));
  }

  dispose(): void {
    stopSubscription(this.#stop);
    this.#stop = undefined;
  }
}

export const deviceKey = (user: string): string => `mha-theme-park:v1:${user}`;
const deviceScope: DocumentKey = { owner: "device", dashboard: "" };

export function readDevice(user: string): PreferenceDocument {
  try {
    const raw = JSON.parse(localStorage.getItem(deviceKey(user)) ?? "null");
    if (raw && Number.isSafeInteger(raw.revision) && raw.revision >= 0) {
      return { ...deviceScope, revision: raw.revision, entries: sanitizeEntries(raw.entries, true, false) };
    }
  } catch {
    // Browser storage can be unavailable or cleared independently.
  }
  return { ...deviceScope, revision: 0, entries: {} };
}

export async function saveDevice(user: string, document: PreferenceDocument): Promise<PreferenceDocument> {
  const key = deviceKey(user);
  const commit = () => {
    if (readDevice(user).revision !== document.revision) throw { code: "conflict" };
    const entries = sanitizeEntries(document.entries, true, false);
    const next = { ...deviceScope, revision: document.revision + 1, entries };
    localStorage.setItem(key, JSON.stringify({ revision: next.revision, entries }));
    return next;
  };
  return navigator.locks ? navigator.locks.request(key, commit) : commit();
}
