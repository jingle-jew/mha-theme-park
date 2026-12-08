import type { Values } from "../registry";
import { artistic, faceOf } from "../screensaver/clockfaces/model";
import { barMode } from "../adapters/bar-aggregation";

export type VisibilityContext = {
  values: Values;
  native?: Readonly<Record<string,string>>;
};
const zero=(value:unknown)=>value===0||typeof value==="string"&&/^0(?:\.0+)?(?:px)?$/.test(value);

/** Pure presentation rules. Never normalize or delete stored preferences here.
 * Uncertain native states must not hide controls that can still take effect. */
export function settingVisible(key:string,{values:v,native:n={}}:VisibilityContext):boolean {
  const clock=v["screensaver.clock"]!==false;
  const art=clock&&artistic(v);
  const saverKind=v["screensaver.kind"];
  const bgKind=v["background.kind"]??({"Couleur unie":"solid","Dégradé":"gradient","Image":"image"} as Record<string,string>)[n["background.kind"]??""];
  const floating=v["sidebar.floating"]===true;
  const notifications=v["sidebar.notificationsFloating"]===true;
  const bars=barMode(v);
  if(key.startsWith("screensaver.clock")&&key!=="screensaver.clock"&&!clock)return false;
  switch(key){
    case "screensaver.clockWeatherEntity":return v["screensaver.clockWeather"]===true;
    case "screensaver.clockFormat":return !["dial","dot"].includes(faceOf(v));
    case "screensaver.kind":return !art;
    case "screensaver.color":return !art&&(saverKind==="solid"||saverKind==="gradient");
    case "screensaver.end":return !art&&saverKind==="gradient";
    case "screensaver.image":return !art&&saverKind==="image";
    case "screensaver.blur":return art||saverKind==="image"||saverKind==="gradient";
    case "background.color":return v["background.kind"]==="solid"||v["background.kind"]==="gradient";
    case "background.end":case "background.angle":return v["background.kind"]==="gradient";
    case "background.image":return v["background.kind"]==="image";
    // Dashboard filters can also style a native wallpaper, independent of
    // whether MHA owns the background itself.
    case "background.blur":return bgKind!=="solid";
    case "frame.margin":case "frame.radius":case "frame.border":return v["frame.enabled"]===true;
    case "sidebar.radius":case "sidebar.floatingBorderWidth":case "sidebar.floatingShadow":return floating||notifications;
    case "sidebar.floatingBorder":return (floating||notifications)&&!zero(v["sidebar.floatingBorderWidth"]);
    case "sidebar.shadow":return !floating;
    case "sidebar.border":return v["sidebar.dividers"]!==false;
    case "header.color":return v["header.sameAsPage"]!==true&&!(v["header.sameAsPage"]===undefined&&n["header.sameAsPage"]==="Oui"&&v["header.color"]===undefined);
    case "header.border":return v["header.divider"]!==false;
    case "tabs.content":return v["tabs.style"]!=="hidden";
    case "charts.barSpacing":return bars;
    case "charts.points":case "charts.smooth":case "charts.lineWidth":case "charts.fill":return !bars;
    case "charts.barMethod":
      // An unset interval can be activated by setting a method. Keep that
      // entry point available, including for native curves.
      return v["charts.barInterval"]!=="none";
    case "gauges.ticks":return v["gauges.style"]==="graduated";
    // Thickness, bounds, threshold colors and fallback color also affect
    // the native gauge or the slider variants; never hide those.
    case "cards.border":return !zero(v["cards.borderWidth"]??n["cards.borderWidth"]);
    case "animations.duration":return v["animations.sidebarItems"]!==false||v["animations.settingsItems"]!==false;
    default:return true;
  }
}
