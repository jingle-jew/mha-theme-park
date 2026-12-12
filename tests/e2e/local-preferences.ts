import { readFileSync } from "node:fs";
import type {Page} from "@playwright/test";
import type {Application,Entries,Values} from "../../frontend/src/registry";
import type {LabSocket} from "../lab/provision.mjs";
const registry=JSON.parse(readFileSync(new URL("../../custom_components/mha_theme_park/registry.json",import.meta.url),"utf8")) as Record<string,{application?:Application}>;
export type LocalDocument={revision:number;enabled:boolean;entries:Entries};
export async function coreVersion(page:Page):Promise<string>{
  await page.waitForFunction(()=>!!(document.querySelector("home-assistant") as any)?.hass?.config?.version);
  return page.evaluate(()=>(document.querySelector("home-assistant") as any).hass.config.version);
}
export async function readLocal(page:Page):Promise<LocalDocument>{
  await page.waitForFunction(()=>!!(document.querySelector("home-assistant") as any)?.hass?.user?.id);
  return page.evaluate(()=>{
    const id=(document.querySelector("home-assistant") as any).hass.user.id;
    return JSON.parse(localStorage.getItem("mha-theme-park:v2:"+id)??'{"revision":0,"enabled":true,"entries":{}}');
  });
}
export async function writeLocal(page:Page,entries:Entries,enabled=true){
  await page.waitForFunction(()=>!!(document.querySelector("home-assistant") as any)?.hass?.user?.id);
  await page.evaluate(({entries,enabled})=>{
    const id=(document.querySelector("home-assistant") as any).hass.user.id;
    const key="mha-theme-park:v2:"+id;
    const oldValue=localStorage.getItem(key);
    const next=JSON.stringify({revision:(JSON.parse(oldValue??"{}").revision??0)+1,enabled,entries});
    localStorage.setItem(key,next);
    window.dispatchEvent(new StorageEvent("storage",{key,oldValue,newValue:next}));
  },{entries:Object.fromEntries(Object.entries(entries).map(([key,entry])=>[key,{...entry,apply:registry[key.split("@")[0]!]?.application??entry.apply}])),enabled});
}
export const writeValues=(page:Page,values:Values,enabled=true)=>writeLocal(page,Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value,apply:"frontend"}])),enabled);
/** Seed an isolated browser context, never the legacy HA store. */
export async function localLab(page:Page,tokens:unknown,ws:LabSocket){
  const user=await ws.call<{id:string}>({type:"auth/current_user"});
  const key="mha-theme-park:v2:"+user.id;
  await page.addInitScript(({tokens,key})=>{
    if(!localStorage.getItem("hassTokens"))localStorage.setItem("hassTokens",JSON.stringify(tokens));
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({revision:1,enabled:true,entries:{}}));
  },{tokens,key});
  await page.goto("/mha-theme-park");
  await page.waitForFunction(()=>!!(document.querySelector("home-assistant") as any)?.hass?.user?.id);
  return {read:()=>readLocal(page),write:(entries:Entries)=>writeLocal(page,entries),key};
}
