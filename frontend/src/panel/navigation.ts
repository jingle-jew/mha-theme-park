import { text } from "../i18n";
import { availableModuleIds, modules, owns, type ModuleId } from "../modules/registry";
import { gaugesAvailable } from "../modules/availability";

export const panelPath="/mha-theme-park";
export const tools = {
  transfer: {label:"Import / export",icon:"mdi:swap-horizontal",description:"JSON presets and YAML themes"},
  diagnostic: {label:"Diagnostics",icon:"mdi:cog-outline",description:"Engine status and compatibility"},
} as const;
export type PageId="home"|ModuleId|keyof typeof tools;
export const groups: readonly {label:string;pages:readonly Exclude<PageId,"home">[]}[]=[
  {label:"Appearance",pages:["palette","shapes","cards","background"]},
  {label:"Interface",pages:["sidebar","header","global","animations","screensaver"]},
  {label:"Visualization",pages:gaugesAvailable?["charts","gauges"]:["charts"]},
  {label:"Tools",pages:["advanced","transfer","diagnostic"]},
];
export function pageFromPath(pathname:string):PageId {
  const parts=pathname.replace(/\/+$/,"").split("/");
  if(parts[1]!=="mha-theme-park" || parts.length!==3) return "home";
  const id=parts[2]==="tabs"?"header":parts[2]==="wall"?"screensaver":parts[2]==="diagnostics"?"diagnostic":parts[2];
  return id && (availableModuleIds.includes(id as ModuleId)||Object.hasOwn(tools,id)) ? id as PageId : "home";
}
export function pagePath(page:PageId):string {return page==="home"?panelPath:panelPath+"/"+(page==="tabs"?"header":page==="diagnostic"?"diagnostics":page);}
export const pageModules = (page:ModuleId): readonly ModuleId[] =>
  page==="header"||page==="tabs"?["header","tabs"]:[page];
export const ownsPage = (page:ModuleId,key:string):boolean => pageModules(page).some(id=>owns(id,key));
export function pageInfo(page:Exclude<PageId,"home">){
  const info=page==="header"||page==="tabs"?{...modules.header,label:"Header and tabs",description:"Header, actions and dashboard navigation"}:Object.hasOwn(modules,page)?modules[page as ModuleId]:tools[page as keyof typeof tools];
  return {...info,label:text(info.label),description:text(info.description)};
}
export function pageLink(page:PageId,search=""):string {
  // Retain explicit safe-mode query and other HA query flags during navigation.
  return pagePath(page)+search;
}
export function plainNavigation(event:MouseEvent):boolean {
  return !event.defaultPrevented && event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
