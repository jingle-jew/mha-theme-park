import { Draft } from "./draft";
import type { PreferenceDocument } from "./preferences";

type Job = {
  actor: string;
  timer?: ReturnType<typeof setTimeout>;
  held?: boolean;
  queued: boolean;
  running: boolean;
  error?: unknown;
  validate: (document: PreferenceDocument) => boolean;
  after?: () => Promise<void>;
};
export class AutoSaveQueue extends EventTarget {
  #jobs = new Map<Draft, Job>();
  #chain: Promise<void> = Promise.resolve();
  constructor(private readonly io: {
    actor: () => string | undefined;
    save: (document: PreferenceDocument) => Promise<PreferenceDocument>;
    refresh: (document: PreferenceDocument) => Promise<PreferenceDocument>;
  }) { super(); }
  #changed() { this.dispatchEvent(new Event("change")); }
  get pending() { return this.#jobs.size > 0; }
  status(draft: Draft) {
    const job = this.#jobs.get(draft);
    return job?.error ? "error" : job ? "pending" : draft.dirty ? "pending" : "saved";
  }
  get failures() {return [...this.#jobs].filter(([,job])=>job.error).map(([draft])=>draft);}
  error(draft: Draft) { return this.#jobs.get(draft)?.error; }
  has(draft: Draft) { return this.#jobs.has(draft); }
  schedule(draft: Draft, delay: number, validate: Job["validate"], after?: Job["after"]) {
    const actor = this.io.actor();
    if (!actor) return;
    let job = this.#jobs.get(draft);
    if (!job) { job = {actor, queued:false, running:false, validate}; this.#jobs.set(draft,job); }
    job.validate = validate;
    if (after) job.after = after;
    if (job.timer) clearTimeout(job.timer);
    job.timer = undefined;
    job.held=delay<0;
    if (!job.error&&!job.held) job.timer = setTimeout(() => { job!.timer=undefined; this.#queue(draft,job!); },delay);
    this.#changed();
  }
  #queue(draft: Draft, job: Job) {
    if (job.queued || job.running || job.error || this.#jobs.get(draft)!==job) return;
    job.queued=true;
    this.#chain=this.#chain.then(async()=>{
      job.queued=false;
      if (this.#jobs.get(draft)!==job || job.error) return;
      if (job.timer||job.held) return; // more edits are still being coalesced
      job.running=true; this.#changed();
      try {
        if (job.actor!==this.io.actor()) throw Error("Account changed");
        if (draft.dirty) {
          const submitted=draft.document;
          if (!job.validate(submitted)) throw Error("Circular CSS reference");
          const persisted=await this.io.save(submitted);
          if (job.actor!==this.io.actor()) throw Error("Account changed");
          draft.acknowledgeAll(submitted,persisted);
        }
        if (job.after && !draft.dirty) { await job.after(); job.after=undefined; }
      } catch(error) {job.error=error;}
      finally {
        job.running=false;
        if (!job.error && !draft.dirty && !job.after && !job.timer && !job.held) this.#jobs.delete(draft);
        else if (!job.timer && !job.held && !job.error) this.#queue(draft,job);
        this.#changed();
      }
    });
  }
  flush(draft: Draft) {
    const job=this.#jobs.get(draft); if(!job)return;
    if(job.timer)clearTimeout(job.timer);
    job.timer=undefined;job.held=false;this.#queue(draft,job);
  }
  flushAll() { for(const draft of this.#jobs.keys())this.flush(draft); }
  async settle() {
    this.flushAll();
    let chain:Promise<void>;
    do {chain=this.#chain;await chain;}while(chain!==this.#chain);
    return !this.pending;
  }
  async retry(draft: Draft) {
    const job=this.#jobs.get(draft);
    if(!job?.error||job.actor!==this.io.actor())return;
    try {
      const base=await this.io.refresh(draft.document);
      if(job.actor!==this.io.actor())return;
      draft.rebase(base);
      job.error=undefined;job.held=false;
      this.#queue(draft,job);
    } catch(error){job.error=error;}
    this.#changed();
  }
  discard(draft: Draft) {
    const job=this.#jobs.get(draft);
    if(!job?.error||job.running)return;
    if(job.timer)clearTimeout(job.timer);
    draft.discard(()=>true);
    this.#jobs.delete(draft);this.#changed();
  }
  clear() {
    for(const job of this.#jobs.values())if(job.timer)clearTimeout(job.timer);
    this.#jobs.clear();this.#changed();
  }
}
