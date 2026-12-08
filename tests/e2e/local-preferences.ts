import type {Page} from "@playwright/test";
import type {Entries} from "../../frontend/src/registry";
import type {LabSocket} from "../lab/provision.mjs";
/** Seed a dedicated browser context, never the legacy HA store. */
export async function localLab(page:Page,tokens:unknown,ws:LabSocket){
  const user=await ws.call<{id:string}>({type:"auth/current_user"});
  const key="mha-theme-park:v2:"+user.id;
  await page.addInitScript(({tokens,key})=>{if(!localStorage.getItem("hassTokens"))localStorage.setItem("hassTokens",JSON.stringify(tokens));if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({revision:1,enabled:true,entries:{}}));},{tokens,key});
  await page.goto("/mha-theme-park");
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),key) as Promise<{revision:number;enabled:boolean;entries:Entries}>;
  const write=(entries:Entries)=>page.evaluate(({key,entries})=>{const old=localStorage.getItem(key)!;const previous=JSON.parse(old);const next=JSON.stringify({...previous,revision:previous.revision+1,entries});localStorage.setItem(key,next);window.dispatchEvent(new StorageEvent("storage",{key,oldValue:old,newValue:next}));},{key,entries});
  return {read,write,key};
}
