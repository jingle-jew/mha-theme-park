import {describe,it,expect,vi} from "vitest";
import {AutoSaveQueue} from "../src/autosave";
import {Draft} from "../src/draft";
import {resolve,resolveRaw,type PreferenceDocument} from "../src/preferences";
import {animationRules} from "../src/adapters/animations";
const document=():PreferenceDocument=>({owner:"personal",dashboard:"",revision:0,entries:{}});
const entry=(value:number|boolean)=>({value,apply:"frontend" as const});
describe("serialized autosave",()=>{
  it("coalesces rapid changes and retains a reversal during an in-flight save",async()=>{
    let base=document(),finish:()=>void=()=>{};
    const writes:PreferenceDocument[]=[];
    const queue=new AutoSaveQueue({actor:()=>"user",refresh:async()=>base,save:async d=>{
      writes.push(d);
      if(writes.length===1)await new Promise<void>(r=>{finish=r;});
      base={...d,revision:d.revision+1};return base;
    }});
    const draft=new Draft(base);
    draft.edit("cards.opacity",entry(20));queue.schedule(draft,300,()=>true);
    draft.edit("cards.opacity",entry(30));queue.schedule(draft,300,()=>true);
    const done=queue.settle();
    await vi.waitFor(()=>expect(writes.length).toBe(1));
    expect(writes[0]?.entries["cards.opacity"]?.value).toBe(30);
    draft.edit("cards.opacity",undefined);queue.schedule(draft,0,()=>true);
    finish();await done;await queue.settle();
    expect(writes.length).toBe(2);
    expect(base.entries).toEqual({});
    expect(queue.pending).toBe(false);
  });
  it("retains conflicting changes and rebases only after explicit retry",async()=>{
    let base=document(),fail=true;
    const queue=new AutoSaveQueue({actor:()=>"user",refresh:async()=>base,save:async d=>{
      if(fail)throw {code:"conflict"};
      base={...d,revision:d.revision+1};return base;
    }});
    const draft=new Draft(base);
    draft.edit("module.cards.suspended",entry(false));queue.schedule(draft,0,()=>true);
    expect(await queue.settle()).toBe(false);
    expect(queue.status(draft)).toBe("error");
    base={...base,revision:1,entries:{"cards.opacity":entry(15)}};
    fail=false;await queue.retry(draft);await queue.settle();
    expect(base.entries).toEqual({"module.cards.suspended":entry(false),"cards.opacity":entry(15)});
  });
  it("does not write during a held slider gesture",async()=>{
    let base=document();const save=vi.fn(async(d:PreferenceDocument)=>base={...d,revision:d.revision+1});
    const queue=new AutoSaveQueue({actor:()=>"user",refresh:async()=>base,save});
    const draft=new Draft(base);draft.edit("cards.opacity",entry(20));queue.schedule(draft,-1,()=>true);
    await new Promise(r=>setTimeout(r,20));expect(save).not.toHaveBeenCalled();
    queue.flush(draft);await queue.settle();expect(save).toHaveBeenCalledTimes(1);
  });
});
describe("animations",()=>{
  it("is opt-in, independent of sidebar styling, and respects reduced motion",()=>{
    const d=document();d.entries["sidebar.floating"]=entry(true);
    expect(resolveRaw([d],undefined,"light")["module.animations.suspended"]).toBe(true);
    expect(resolve([d],undefined,"light")["animations.sidebarItems"]).toBeUndefined();
    d.entries["module.animations.suspended"]=entry(false);
    const v=resolve([d],undefined,"light");
    expect(v["animations.duration"]).toBe(160);
    const root={host:{localName:"ha-sidebar"}} as ShadowRoot;
    expect(animationRules(root,v)).toContain("prefers-reduced-motion:no-preference");
    expect(animationRules(root,v)).toContain("160ms");
    const mha={host:{localName:"mha-theme-park-editor"}} as ShadowRoot;
    const native={host:{localName:"ha-config-navigation-list"}} as ShadowRoot;
    expect(animationRules(mha,v)).toContain('.native-library ha-list-item-button[data-mha-page]');
    expect(animationRules(mha,v)).toContain('[slot="start"]');
    expect(animationRules(mha,v)).not.toContain('[slot="supporting-text"]');
    expect(animationRules(mha,v)).not.toContain('[slot="headline"]');
    expect(animationRules(mha,v)).toContain('translateX(-3px)');
    expect(animationRules(native,v)).toContain('translateX(3px)');
    expect(animationRules(native,v)).toContain("::part(start)");
    expect(animationRules(native,v)).not.toContain("::part(content)");
    expect(animationRules(native,v)).not.toContain("::part(end)");
    expect(animationRules(native,{...v,"animations.settingsItems":false})).toBe("");
    const dashboard={host:{localName:"ha-config-dashboard"}} as ShadowRoot;
    const alerts={...v,"native.collapsibleAlerts":true,"animations.duration":240};
    expect(animationRules(dashboard,alerts)).toContain('.dashboard-alert-card[data-mha-alert] > .dashboard-alert-title > a');
    expect(animationRules(dashboard,alerts)).toContain(" > [data-mha-alert-icon]");
    expect(animationRules(dashboard,alerts)).toContain("240ms");
    expect(animationRules(dashboard,alerts)).not.toContain("data-mha-alert-toggle");
    expect(animationRules(dashboard,{...alerts,"animations.settingsItems":false})).toBe("");
    expect(animationRules(dashboard,{...alerts,"native.collapsibleAlerts":false})).toBe("");
    expect(animationRules(mha,{...v,"animations.settingsItems":false})).toBe("");
    expect(animationRules(mha,{...v,"animations.duration":240})).toContain("240ms");

    d.entries["animations.sidebarItems"]=entry(false);
    expect(animationRules(root,resolve([d],undefined,"light"))).toBe("");
    d.entries["module.animations.suspended"]=entry(true);
    expect(resolve([d],undefined,"light")["animations.duration"]).toBeUndefined();
    expect(resolve([d],undefined,"light")["sidebar.floating"]).toBe(true);
  });
});
