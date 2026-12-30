import { chartDefaults } from "./modules/chart-defaults";
import type { Hass } from "./ha";
import { dashboardPattern, definitions, setting, sanitizeEntries, migrateScreensaverEntries, type Entries, type Mode, type Values } from "./registry";
import { moduleAvailable, moduleIds, moduleOf, suspensionKey } from "./modules/registry";
import { saverDim } from "./screensaver/clockfaces/model";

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

/** Explicit suspension masks inherited visual values after a profile reset.
 * Screen saver is device-local; never write its state to server documents. */
export function resetEntries(key: DocumentKey): Entries {
  return Object.fromEntries(moduleIds.filter(id=>key.owner==="device" || id!=="screensaver")
    .map(id=>[suspensionKey(id),{value:true,apply:key.dashboard?"dashboards":"frontend"}]));
}

function preferenceScopes(dashboard: string | undefined): DocumentKey[] {
  const priorities: DocumentKey[] = [{ owner: "shared", dashboard: "" }];
  if (dashboard) priorities.push({ owner: "shared", dashboard });
  priorities.push({ owner: "personal", dashboard: "" });
  if (dashboard) priorities.push({ owner: "personal", dashboard });
  priorities.push({ owner: "device", dashboard: "" });

  return priorities;
}

function resolveDocuments(documents:PreferenceDocument[],priorities:DocumentKey[],dashboard:string|undefined,mode:Mode,active=false):Values {
  const result: Values = {};
  const legacyConfigured = new Set<string>();
  for (const key of priorities) {
    const entries = getDocument(documents, key).entries;
    const keys = new Set([...Object.keys(definitions), ...Object.keys(entries).map(id => id.split("@")[0]!)]);
    for (const id of keys) {
      const definition = setting(id);
      if (!definition || (definition.device && key.owner!=="device")) continue;
      const applicable = (entry: Entries[string] | undefined) => entry && (entry.apply === "frontend" || dashboard !== undefined || (!key.dashboard && (id.startsWith("frame.") || definition.interfaceWide)));
      // Existing documents with visual overrides but no explicit state
      // predate opt-in. Keep those modules active across both color modes.
      const module = moduleOf(id);
      if (module && !id.startsWith("module.") &&
          (applicable(entries[id]) || applicable(entries[`${id}@light`]) || applicable(entries[`${id}@dark`])))
        legacyConfigured.add(module);
      const specific = definition.modes ? entries[`${id}@${mode}`] : undefined;
      const general = entries[id];
      const entry = applicable(specific) ? specific : applicable(general) ? general : undefined;
      if (!entry) continue;
      const previous = result[id];
      if ((definition.type === "names" || definition.type === "icons" || definition.type === "colors" || definition.type === "gauge-families") && typeof previous === "object" && typeof entry.value === "object") {
        result[id] = { ...previous, ...entry.value };
      } else {
        result[id] = entry.value;
      }
    }
  }
  // Older preferences and presets used the task setting for both panels.
  // An explicit calendar choice (including false) always takes precedence.
  if (result["native.calendar"] === undefined && result["native.todo"] !== undefined)
    result["native.calendar"] = result["native.todo"];
  // The floating sidebar supplies a legacy header default. Only an explicit
  // suspension of Header suppresses that default.
  const headerSuspended = result[suspensionKey("header")] === true;
  for (const module of moduleIds) {
    const key = suspensionKey(module);
    if (!moduleAvailable(module)) result[key] = true;
    else if (result[key] === undefined) result[key] = !legacyConfigured.has(module);
  }
  if(result[suspensionKey("charts")]===false){
    for(const [key,value] of Object.entries(chartDefaults(result)))result[key]??=value;
  }
  if (result[suspensionKey("animations")] === false) {
    result["animations.sidebarItems"] ??= true;
    result["animations.settingsItems"] ??= true;
    result["animations.newActivity"] ??= true;
    result["animations.duration"] ??= 160;
  }
  if(result[suspensionKey("screensaver")]===false){
    result["screensaver.delay"] ??= 120;
    result["screensaver.clock"] ??= true;
    result["screensaver.dim"] ??= saverDim(result);
  }
  if (!active) return result;
  const values = activeValues(result);
  if (headerSuspended && values["sidebar.floating"] === true) values["native.floatingHeader"] = false;
  return values;
}

export function resolveRaw(documents: PreferenceDocument[], dashboard: string | undefined, mode: Mode): Values {
  return resolveDocuments(documents, preferenceScopes(dashboard), dashboard, mode);
}

export function resolve(documents: PreferenceDocument[], dashboard: string | undefined, mode: Mode): Values {
  return resolveDocuments(documents, preferenceScopes(dashboard), dashboard, mode, true);
}

export function resolveDeviceRaw(document:PreferenceDocument|undefined,dashboard:string|undefined,mode:Mode):Values {
  return resolveDocuments(document?[document]:[],[deviceScope],dashboard,mode);
}
export function resolveDevice(document:PreferenceDocument|undefined,dashboard:string|undefined,mode:Mode):Values {
  return resolveDocuments(document?[document]:[],[deviceScope],dashboard,mode,true);
}
function activeValues(raw:Values):Values {
  const suspended = new Set(moduleIds.filter(id => raw[suspensionKey(id)] === true));
  return Object.fromEntries(Object.entries(raw).filter(([key]) => {
    const id = moduleOf(key);
    return !key.startsWith("module.") && (!id || (moduleAvailable(id) && !suspended.has(id)));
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

/** The legacy server document is read once, solely for migration. */
export async function loadLegacy(hass: Hass): Promise<Snapshot> {
  const snapshot=readSnapshot(await hass.callWS<Snapshot>({type:"mha_theme_park/get"}));
  if(snapshot.available===false)throw Error("Legacy preferences unavailable");
  return snapshot;
}

export const deviceKey = (user: string): string => `mha-theme-park:v2:${user}`;
export const legacyDeviceKey = (user: string): string => `mha-theme-park:v1:${user}`;
export const deviceScope: DocumentKey = {owner:"device",dashboard:""};
export interface DeviceDocument extends PreferenceDocument {enabled:boolean}
const emptyDevice = (): DeviceDocument => ({...deviceScope,revision:0,entries:{},enabled:true});

/** Only explicitly configured entries are migrated. Collapse the old hierarchy
 * at the chosen dashboard, preserving light/dark precedence and map merging.
 * Keep the original storage untouched for rollback. */
export function migrateLegacy(documents: PreferenceDocument[], dashboard?: string): Entries {
  const priorities: DocumentKey[] = [{owner:"shared",dashboard:""}];
  if(dashboard)priorities.push({owner:"shared",dashboard});
  priorities.push({owner:"personal",dashboard:""});
  if(dashboard)priorities.push({owner:"personal",dashboard});
  priorities.push(deviceScope);
  const result: Entries = {};
  for(const scope of priorities){
    const entries=getDocument(documents,scope).entries;
    for(const [key,entry] of Object.entries(entries)){
      const def=setting(key);
      if(!def||def.device&&scope.owner!=="device")continue;
      if(!key.includes("@")&&def.modes){delete result[key+"@light"];delete result[key+"@dark"];}
      const old=result[key];
      const value=(def.type==="names"||def.type==="icons"||def.type==="colors")&&old&&typeof old.value==="object"&&typeof entry.value==="object"?{...old.value,...entry.value}:entry.value;
      result[key]={value,apply:def.application??"frontend"};
    }
    // Within the same scope explicit mode-specific entries always win.
    for(const [key,entry] of Object.entries(entries))if(key.includes("@")&&setting(key))result[key]={value:entry.value,apply:setting(key)!.application??"frontend"};
  }
  return sanitizeEntries(result,true,false);
}

export function readDevice(user:string):DeviceDocument|undefined {
  const stored=localStorage.getItem(deviceKey(user));
  if(stored===null)return;
  const raw=JSON.parse(stored);
  if(!raw||!Number.isSafeInteger(raw.revision)||raw.revision<0||typeof raw.enabled!=="boolean")throw Error("Invalid local preferences");
  return {...deviceScope,revision:raw.revision,entries:sanitizeEntries(raw.entries,true,false),enabled:raw.enabled};
}
function persist(user:string,document:DeviceDocument):DeviceDocument {
  localStorage.setItem(deviceKey(user),JSON.stringify({revision:document.revision,entries:document.entries,enabled:document.enabled}));
  return document;
}
async function locked<T>(user:string,fn:()=>T):Promise<T>{
  return navigator.locks?navigator.locks.request(deviceKey(user),fn):fn();
}
export async function initializeDevice(user:string,legacy:Snapshot,dashboard?:string):Promise<DeviceDocument>{
  return locked(user,()=>{
    const existing=readDevice(user);if(existing)return existing;
    let local=emptyDevice();
    const old=localStorage.getItem(legacyDeviceKey(user));
    if(old!==null){const parsed=JSON.parse(old);local={...local,entries:migrateScreensaverEntries(parsed?.entries)};}
    return persist(user,{...local,revision:1,enabled:legacy.enabled,entries:migrateLegacy([...legacy.documents,local],dashboard)});
  });
}
export async function saveDevice(user:string,document:PreferenceDocument,enabled?:boolean):Promise<DeviceDocument>{
  return locked(user,()=>{
    const current=readDevice(user);
    if(!current||current.revision!==document.revision)throw {code:"conflict"};
    if(!sameKey(document,deviceScope))throw Error("Only local preferences are writable");
    return persist(user,{...deviceScope,revision:current.revision+1,entries:sanitizeEntries(Object.fromEntries(Object.entries(document.entries).map(([key,e])=>[key,{...e,apply:setting(key)?.application??"frontend"}])),true,false),enabled:enabled??current.enabled});
  });
}
