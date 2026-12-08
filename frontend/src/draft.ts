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
    return this.documentFor(() => true);
  }

  dirtyFor(matches: (key: string) => boolean): boolean {
    return [...this.#changes.keys()].some(matches);
  }

  documentFor(matches: (key: string) => boolean): PreferenceDocument {
    const entries: Entries = { ...this.base.entries };
    for (const [key, change] of this.#changes) {
      if (!matches(key)) continue;
      if (change) entries[key] = change;
      else delete entries[key];
    }
    return { ...this.base, entries };
  }

  discard(matches: (key: string) => boolean): void {
    for (const key of this.#changes.keys()) if (matches(key)) this.#changes.delete(key);
  }

  acknowledge(submitted: PreferenceDocument, persisted: PreferenceDocument, matches: (key: string) => boolean): void {
    if (!sameKey(this.base, submitted) || !sameKey(submitted, persisted) ||
        this.base.revision !== submitted.revision || persisted.revision !== submitted.revision + 1 ||
        !sameValue(submitted.entries, persisted.entries)) throw Error("Unexpected saved revision");
    for (const [key, change] of this.#changes) {
      if (matches(key) && sameValue(change, submitted.entries[key])) this.#changes.delete(key);
    }
    this.rebase(persisted);
  }

  /** A newer edit (including reverting a submitted value) wins over the
   * in-flight write. Rebuild the delta against the acknowledged snapshot. */
  acknowledgeAll(submitted: PreferenceDocument, persisted: PreferenceDocument): void {
    if (!sameKey(this.base,submitted) || !sameKey(submitted,persisted) ||
        this.base.revision!==submitted.revision ||
        ![submitted.revision,submitted.revision+1].includes(persisted.revision) ||
        !sameValue(submitted.entries,persisted.entries)) throw Error("Unexpected saved revision");
    const desired=this.document.entries;
    this.base=persisted;
    this.#changes.clear();
    for(const key of new Set([...Object.keys(desired),...Object.keys(persisted.entries)]))
      this.edit(key,desired[key]);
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
