import { sameKey, type PreferenceDocument } from "./preferences";
import type { Entries, Entry } from "./registry";

export function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) =>
    Object.hasOwn(right, key) && sameValue((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

export class Draft {
  #changes = new Map<string, Entry | undefined>();
  constructor(private base: PreferenceDocument) {}

  get dirty(): boolean { return this.#changes.size > 0; }
  get document(): PreferenceDocument {
    const entries: Entries = { ...this.base.entries };
    for (const [key, change] of this.#changes) {
      if (change) entries[key] = change;
      else delete entries[key];
    }
    return { ...this.base, entries };
  }

  edit(key: string, entry: Entry | undefined): void {
    if (sameValue(this.base.entries[key], entry)) this.#changes.delete(key);
    else this.#changes.set(key, entry);
  }

  reset(keys = Object.keys(this.document.entries)): void {
    for (const key of keys) this.edit(key, undefined);
  }

  rebase(base: PreferenceDocument): void {
    if (!sameKey(this.base, base)) throw Error("Wrong draft scope");
    this.base = base;
    for (const [key, entry] of this.#changes) this.edit(key, entry);
  }
}
