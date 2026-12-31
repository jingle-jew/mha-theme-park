import { t, type TranslationKey } from "../i18n";
import type { ModuleId } from "../modules/registry";
import { definitions } from "../registry";
import { settingVisible, type VisibilityContext } from "./visibility";

/** UI-only organization. Registry keys, module ownership, and storage stay unchanged. */
export type SectionRow = {key:string; label?:TranslationKey; child?:boolean};
export type SettingsSection = {title:TranslationKey; rows:readonly SectionRow[]};
export type SettingsCard = {group:string; title?:TranslationKey; sections:readonly SettingsSection[]; preview?:boolean};
const row=(key:string,label?:TranslationKey,child=false):SectionRow=>({key,label,child});
const child=(key:string,label?:TranslationKey)=>row(key,label,true);
const section=(title:TranslationKey,...rows:SectionRow[]):SettingsSection=>({title,rows});
const card=(group:string,sections:SettingsSection[],title?:TranslationKey,preview=false):SettingsCard=>({group,sections,title,preview});
const list=(...keys:string[])=>keys.map(key=>row(key));
export const sectionCards:Partial<Record<ModuleId,readonly SettingsCard[]>>={
 sidebar:[card("Sidebar",[
  section("section.general",row("sidebar.title","short.title"),row("sidebar.position","short.position"),row("sidebar.notificationsPosition"),row("sidebar.dividers","short.sidebar_separator")),
  section("section.shape",row("sidebar.notificationsFloating"),row("sidebar.floating"),child("sidebar.radius","short.corners"),child("sidebar.floatingBorderWidth","short.outline"),child("sidebar.floatingShadow","short.shadow"),row("sidebar.shadow")),
  section("section.appearance",row("sidebar.opacity","short.opacity"),row("sidebar.blur","short.blur"),row("sidebar.notificationsTransparent")),
  section("section.colors",row("sidebar.color","short.background"),row("sidebar.floatingBorder","short.outline"),row("sidebar.border","short.separator"))
 ]),card("Icons",[section("section.icons",row("icons.sidebar"),row("names.sidebar"))],"ui.name_and_icon")],
 header:[card("Header",[
  section("section.general",row("native.floatingHeader"),row("header.clock"),row("header.actions","short.group_actions"),row("header.divider","short.separator")),
  section("section.appearance",row("header.opacity","short.opacity"),row("header.blur","short.blur"),row("header.shadow","short.shadow")),
  section("section.colors",row("header.sameAsPage"),child("header.color","short.background"),row("header.border","short.separator")),
  section("section.date",row("header.clockDate"),row("header.clockWeekday")),
  section("section.time",row("header.clockStyle","short.style"),row("header.clockBlink"),row("header.clockSeconds"))
 ])],
 tabs:[card("Tabs and title",[section("section.style",row("tabs.style","short.style")),section("section.content",child("tabs.content","short.content"),row("title.visible"))])],
 cards:[card("Cards",[section("section.shape",row("cards.borderWidth","short.outline"),row("cards.shadow","short.shadow")),section("section.appearance",row("cards.opacity","short.opacity"),row("cards.blur","short.blur")),section("section.colors",row("cards.color","short.background"),row("cards.border","short.outline"))],undefined,true),card("Shapes",[section("section.shape",row("shape.tiles","short.corners")),section("section.style",row("tiles.slider","short.slider_style"))],"section.tiles")],
 shapes:[card("Shapes",[section("section.radii",...list("shape.cards","shape.buttons","shape.chips","shape.badges","shape.fields"))],"ui.individual_radii"),card("Controls",[section("section.style",row("buttons.button","short.buttons"),row("buttons.chip","short.chips"),row("buttons.badge","short.badges"),row("fields.style","short.fields")),section("section.colors",row("buttons.active","short.active"),row("buttons.inactive","short.inactive"),row("buttons.hover","short.hover"))],undefined,true),card("Dialogs",[section("section.surface",row("dialog.surfaceOpacity","short.opacity"),row("dialog.surfaceBlur","short.blur"),row("dialog.surfaceColor","short.background")),section("section.background",row("dialog.blur","short.blur"),row("dialog.brightness","short.brightness"))],undefined,true)],
 palette:[card("Palette",[section("section.colors",...list("palette.primary","palette.onPrimary","palette.accent")),section("section.text",...list("palette.text","palette.secondaryText","palette.disabledText")),section("section.surface",...list("palette.background","palette.secondaryBackground","palette.card","palette.border")),section("section.states",...list("palette.active","palette.inactive","palette.success","palette.warning","palette.error","palette.info")),section("section.calendars",row("palette.calendars"))],"ui.individual_colors")],
 background:[card("Background",[section("section.background_type",row("background.kind","short.type"),child("background.color"),child("background.end"),child("background.angle","short.angle"),child("background.image"),child("background.fit"),child("background.zoom"),child("background.positionX"),child("background.positionY")),section("section.appearance",row("background.dim","short.dim"),row("background.blur","short.blur"))],undefined,true)],
 charts:[card("Charts",[section("section.trace",...list("charts.points","charts.smooth","charts.lineWidth","charts.fill","charts.barSpacing")),section("section.axes",...list("charts.grid","charts.axisX","charts.axisY","charts.tooltip")),section("section.aggregation",row("charts.barInterval","short.interval"),child("charts.barMethod","short.method")),section("section.colors",row("charts.color","short.trace_color"))],undefined,true)],
 gauges:[card("Gauges",[section("section.appearance",...list("gauges.animateLiquid","gauges.ticks","gauges.minMax","gauges.thickness")),section("section.colors",...list("gauges.thresholdColors","gauges.color"))],undefined,true)],
 global:[card("Floating frame",[section("section.shape",row("frame.enabled"),child("frame.margin","short.margin"),child("frame.radius","short.corners")),section("section.colors",row("frame.border","short.outline"))]),card("Native pages",[section("section.general",...list("native.floatingLists","native.activity","native.history","native.todo","native.calendar","native.mediaFloating","native.settingsCards","native.settingsIcons","native.collapsibleAlerts"))]),card("Icons",[section("section.icons",row("icons.settings"),row("names.settings"))],"ui.name_and_icon")],
 animations:[card("Item animations",[section("section.animated_elements",...list("animations.sidebarItems","animations.settingsItems","animations.newActivity")),section("section.duration",row("animations.duration","short.duration"))])],
 screensaver:[card("Screensaver",[section("section.general",...list("screensaver.delay","screensaver.clockOled"))],"section.general"),card("Screensaver",[section("section.general",row("screensaver.clock"),child("screensaver.clockAnimated")),section("section.appearance",row("screensaver.clockSize","short.size"),row("screensaver.clockOpacity","short.opacity"),row("screensaver.clockPosition","short.position")),section("section.colors",row("screensaver.clockColorSource","short.source"),child("screensaver.clockPalette","short.palette"),child("screensaver.clockColor","short.main_color"),child("screensaver.clockAccent","short.accent"))],"ui.clock_faces"),card("Screensaver",[section("section.background_type",row("screensaver.backgroundMode","short.type"),child("screensaver.gradientSource"),child("screensaver.color"),child("screensaver.end"),child("screensaver.image")),section("section.appearance",row("screensaver.backgroundTransparency","short.opacity"),row("screensaver.blur","short.blur"),row("screensaver.dim","short.dim"))],"ui.background"),card("Screensaver",[section("section.general",row("screensaver.clockFormat"),row("screensaver.clockDate"),row("screensaver.clockWeather"),child("screensaver.clockWeatherEntity"))],"ui.information")]
};
export const cardKeys=(card:SettingsCard)=>card.sections.flatMap(s=>s.rows.map(r=>r.key));
export function visibleSections(card:SettingsCard,context:VisibilityContext){
 return card.sections.map(s=>({...s,rows:s.rows.filter(r=>!!definitions[r.key]&&settingVisible(r.key,context))})).filter(s=>s.rows.length);
}
export function rowLabel(row:SectionRow){return row.label?t(row.label):undefined;}
