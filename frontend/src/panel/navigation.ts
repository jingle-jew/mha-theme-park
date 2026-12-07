import { moduleIds, modules, type ModuleId } from "../modules/registry";

export const panelPath="/mha-theme-park";
export const tools = {
  portee: {label:"Portée",icon:"mdi:target",description:"Compte, dashboard et application"},
  transfer: {label:"Importer / exporter",icon:"mdi:swap-horizontal",description:"Presets JSON et thèmes YAML"},
  diagnostic: {label:"Diagnostics",icon:"mdi:cog-outline",description:"État du moteur et compatibilité"},
} as const;
export type PageId="home"|ModuleId|keyof typeof tools;
export const groups: readonly {label:string;pages:readonly Exclude<PageId,"home">[]}[]=[
  {label:"Apparence",pages:["palette","shapes","cards","background"]},
  {label:"Interface",pages:["sidebar","header","tabs","global"]},
  {label:"Visualisation",pages:["charts","gauges"]},
  {label:"Outils",pages:["wall","advanced","portee","transfer","diagnostic"]},
];
export function pageFromPath(pathname:string):PageId {
  const parts=pathname.replace(/\/+$/,"").split("/");
  if(parts[1]!=="mha-theme-park" || parts.length!==3) return "home";
  const id=parts[2]==="scope"?"portee":parts[2]==="diagnostics"?"diagnostic":parts[2];
  return id && (moduleIds.includes(id as ModuleId)||Object.hasOwn(tools,id)) ? id as PageId : "home";
}
export function pagePath(page:PageId):string {return page==="home"?panelPath:panelPath+"/"+(page==="portee"?"scope":page==="diagnostic"?"diagnostics":page);}
export function pageInfo(page:Exclude<PageId,"home">){return Object.hasOwn(modules,page)?modules[page as ModuleId]:tools[page as keyof typeof tools];}
export function pageLink(page:PageId,search=""):string {
  // Retain explicit safe-mode query and other HA query flags during navigation.
  return pagePath(page)+search;
}
export function plainNavigation(event:MouseEvent):boolean {
  return !event.defaultPrevented && event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
